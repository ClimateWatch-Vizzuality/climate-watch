# Require TF version to be same as or greater than 0.15.0
terraform {
  backend "s3" {
    region = "us-east-1"
    key    = "core.tfstate"
    # Created by the bootstrap module
    dynamodb_table = "aws-locks"
    encrypt = true
  }
}

data "aws_vpc" "default_vpc" {
  default = true
}

data "aws_subnet_ids" "subnet_ids" {
  vpc_id = data.aws_vpc.default_vpc.id
}

# A load balancer needs subnets in at least two availability zones, and each zone costs a
# public IPv4 address. The servers are all in us-east-1a, so more zones add cost, not uptime.
data "aws_subnet_ids" "load_balancer" {
  vpc_id = data.aws_vpc.default_vpc.id

  filter {
    name   = "availability-zone"
    values = var.load_balancer_availability_zones
  }
}

module "bootstrap" {
  source               = "./modules/bootstrap"
  s3_bucket            = var.tf_state_bucket
  dynamo_db_table_name = var.dynamo_db_lock_table_name
  tags                 = local.tags
}

resource "aws_security_group" "postgresql_access" {
  vpc_id      = data.aws_vpc.default_vpc.id
  description = "SG allowing access to the Postgres SG"

  tags = merge(
    {
      Name = "EC2 SG to access RDS"
    },
    local.tags
  )
}

resource "aws_security_group_rule" "port_forward_postgres" {
  type                     = "egress"
  from_port                = module.postgresql.port
  to_port                  = module.postgresql.port
  protocol                 = "-1"
  source_security_group_id = module.postgresql.security_group_id
  security_group_id        = aws_security_group.postgresql_access.id
}

resource "aws_security_group" "redis_access" {
  vpc_id      = data.aws_vpc.default_vpc.id
  description = "SG allowing access to the Redis SG"

  tags = merge(
    {
      Name = "EC2 SG to access Redis"
    },
    local.tags
  )
}

resource "aws_security_group_rule" "port_forward_redis" {
  type                     = "egress"
  from_port                = module.redis.port
  to_port                  = module.redis.port
  protocol                 = "-1"
  source_security_group_id = module.redis.security_group_id
  security_group_id        = aws_security_group.redis_access.id
}

module "postgresql" {
  source = "./modules/postgresql"

  log_retention_period        = var.rds_log_retention_period
  subnet_ids                  = data.aws_subnet_ids.subnet_ids.ids
  project                     = var.project_name
  rds_backup_retention_period = var.rds_backup_retention_period
  rds_user_name               = "postgres"
  rds_engine_version          = var.rds_engine_version
  rds_instance_class          = var.rds_instance_class
  rds_instance_count          = var.rds_instance_count
  tags                        = local.tags
  vpc_id                      = data.aws_vpc.default_vpc.id
  rds_port                    = 5432
  vpc_cidr_block              = data.aws_vpc.default_vpc.cidr_block
}

module "redis" {
  source = "./modules/redis"

  redis_cluster_name = "sidekiq"
  redis_user_name = "sidekiq"
  project                     = var.project_name
  tags                        = local.tags
  vpc_id                      = data.aws_vpc.default_vpc.id
  vpc_cidr_block              = data.aws_vpc.default_vpc.cidr_block
}

module "prod_server" {
  source                    = "./modules/server"
  project                   = var.project_name
  environment = "production"
  region                    = var.aws_region
  tags                      = local.tags
  vpc                       = data.aws_vpc.default_vpc
  user_data                 = data.template_file.server_setup.rendered
  site_server_ami           = data.aws_ami.latest-ubuntu-lts.id
  availability_zone         = "us-east-1a"
  security_group_ids        = [aws_security_group.postgresql_access.id, aws_security_group.redis_access.id]
  lb_security_group_id      = module.prod_load_balancer.lb_security_group_id
  site_server_instance_type = "m6a.xlarge"
  iam_instance_profile      = aws_iam_instance_profile.server.name
}

module "prod_load_balancer" {
  source        = "./modules/lb"
  vpc_id        = data.aws_vpc.default_vpc.id
  subnet_ids    = data.aws_subnet_ids.load_balancer.ids
  project       = var.project_name
  environment = "production"
  ec2_target_id = module.prod_server.ec2_instance_id
  domain        = "www.climatewatchdata.org"
  alt_domains   = ["climatewatchdata.org", "www.beta.climatewatchdata.org", "beta.climatewatchdata.org", "www.climatedata.org", "climatedata.org", ]
  # The module's six-domain certificate expired on 2026-07-08. Production uses separate
  # certificates created outside Terraform: www as the default, the bare domain alongside it.
  default_certificate_arn = "arn:aws:acm:us-east-1:526902458254:certificate/c00f0c80-3b30-4331-90e5-106c765be9cb"
  listener_certificate_arn = "arn:aws:acm:us-east-1:526902458254:certificate/b2124cd2-d22d-4149-b8bc-fb038d70ec33"
  access_logs_bucket       = aws_s3_bucket.climatewatch_aws.bucket

  # The load balancer checks it can write to the bucket when logging is turned on
  depends_on = [aws_s3_bucket_policy.climatewatch_aws]
}

resource "aws_lb_listener_rule" "prod_redirect_domains_http" {
  listener_arn = module.prod_load_balancer.lb_listener_http_arn
  priority     = 100

  action {
    type = "redirect"
    redirect {
      port        = "443"
      status_code = "HTTP_301"
      protocol    = "HTTPS"
      host        = "www.climatewatchdata.org"
    }
  }

  condition {
    host_header {
      values = ["beta.climatewatchdata.org", "www.beta.climatewatchdata.org", "climatewatchdata.org", "www.climatedata.org", "climatedata.org"]
    }
  }
}

resource "aws_lb_listener_rule" "prod_redirect_domains_https" {
  listener_arn = module.prod_load_balancer.lb_listener_https_arn
  priority     = 100

  action {
    type = "redirect"
    redirect {
      port        = "443"
      status_code = "HTTP_301"
      protocol    = "HTTPS"
      host        = "www.climatewatchdata.org"
    }
  }

  condition {
    host_header {
      values = ["beta.climatewatchdata.org", "www.beta.climatewatchdata.org", "climatewatchdata.org", "www.climatedata.org", "climatedata.org"]
    }
  }
}

module "staging_server" {
  source                    = "./modules/server"
  project                   = var.project_name
  environment = "staging"
  region                    = var.aws_region
  tags                      = local.tags
  vpc                       = data.aws_vpc.default_vpc
  user_data                 = data.template_file.server_setup.rendered
  site_server_ami           = data.aws_ami.latest-ubuntu-lts.id
  availability_zone         = "us-east-1a"
  security_group_ids        = [aws_security_group.postgresql_access.id, aws_security_group.redis_access.id, aws_security_group.staging_from_prod_load_balancer.id]
  lb_security_group_id      = module.staging_load_balancer.lb_security_group_id
  site_server_instance_type = "t3.medium"
  iam_instance_profile      = aws_iam_instance_profile.server.name

  # cw-server-staging-new was built by hand in June 2026 (launch template cw-stagig);
  # these match what's running.
  server_name          = "cw-server-staging-new"
  ebs_optimized        = false
  monitoring           = false
  root_volume_size     = 49
  root_volume_name_tag = false
  instance_shared_tags = false
}

module "staging_load_balancer" {
  source        = "./modules/lb"
  vpc_id        = data.aws_vpc.default_vpc.id
  subnet_ids    = data.aws_subnet_ids.subnet_ids.ids
  environment = "staging"
  project       = var.project_name
  ec2_target_id = module.staging_server.ec2_instance_id
  domain        = "staging.climatewatchdata.org"
  access_logs_bucket = aws_s3_bucket.climatewatch_aws.bucket

  depends_on = [aws_s3_bucket_policy.climatewatch_aws]
}

# Staging is moving onto the production load balancer, so there's one load balancer to pay
# for instead of two. The production load balancer sends requests for the staging hostname
# to the staging server. The staging load balancer stays until staging DNS points here.

data "aws_acm_certificate" "staging" {
  domain      = "staging.climatewatchdata.org"
  statuses    = ["ISSUED"]
  most_recent = true
}

resource "aws_alb_listener_certificate" "prod_staging" {
  listener_arn    = module.prod_load_balancer.lb_listener_https_arn
  certificate_arn = data.aws_acm_certificate.staging.arn
}

# Lets the production load balancer reach the staging server
resource "aws_security_group" "staging_from_prod_load_balancer" {
  vpc_id      = data.aws_vpc.default_vpc.id
  name        = "staging-from-prod-lb"
  description = "HTTP from the production load balancer to the staging server"

  ingress {
    from_port       = 80
    to_port         = 80
    protocol        = "tcp"
    security_groups = [module.prod_load_balancer.lb_security_group_id]
  }

  tags = merge({ Name = "Staging from production LB" }, local.tags)
}

resource "aws_lb_target_group" "staging" {
  name     = "staging-on-prod-lb"
  port     = 80
  protocol = "HTTP"
  vpc_id   = data.aws_vpc.default_vpc.id

  health_check {
    path                = "/"
    port                = "traffic-port"
    protocol            = "HTTP"
    interval            = 30
    timeout             = 5
    healthy_threshold   = 5
    unhealthy_threshold = 2
    # The app answers / with a 301 redirect, so a working server returns a 3xx.
    matcher = "200-399"
  }

  tags = local.tags
}

resource "aws_lb_target_group_attachment" "staging" {
  target_group_arn = aws_lb_target_group.staging.arn
  target_id        = module.staging_server.ec2_instance_id
  port             = 80
}

resource "aws_lb_listener_rule" "prod_lb_staging_https" {
  listener_arn = module.prod_load_balancer.lb_listener_https_arn
  priority     = 50

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.staging.arn
  }

  condition {
    host_header {
      values = ["staging.climatewatchdata.org"]
    }
  }
}

# HTTP goes to HTTPS on the same hostname. (The listener's default sends HTTP to www.)
resource "aws_lb_listener_rule" "prod_lb_staging_http" {
  listener_arn = module.prod_load_balancer.lb_listener_http_arn
  priority     = 50

  action {
    type = "redirect"
    redirect {
      port        = "443"
      protocol    = "HTTPS"
      status_code = "HTTP_301"
    }
  }

  condition {
    host_header {
      values = ["staging.climatewatchdata.org"]
    }
  }
}
