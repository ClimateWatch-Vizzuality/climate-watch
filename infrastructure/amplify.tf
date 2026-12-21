# AWS Amplify hosting for the front end. For now it only serves previews: develop,
# and every pull request into develop. Amplify builds each one with amplify.yml
# (bin/build-static) and serves it as a static site.
#
# The API comes from staging through the /api rewrite below, so every preview shares
# staging's API and database. Rewrite rules apply to the whole app, not per branch:
# before a production branch can live here, the front end must call the API through
# CW_API (set per branch) instead of fixed /api/v1 paths, and login cookies must work
# across domains. Then the /api rewrite can go.
#
# Amplify reaches GitHub through the "aws-amplify-us-east-1" GitHub App, installed on
# the ClimateWatch-Vizzuality org for the climate-watch repo only.
#
# The repo is public, so pull requests from forks may get preview builds too. AWS
# allows pull request previews on public repos only for apps without an IAM service
# role, which this app doesn't have (and mustn't get), so a pull request's code can't
# act in AWS. Previews still need the password.

variable "amplify_github_access_token" {
  type        = string
  default     = ""
  sensitive   = true
  description = <<-EOT
    GitHub token used once, when the Amplify app is created, to link the repo through
    the Amplify GitHub App. Use a classic token with only the admin:repo_hook scope and
    a short expiry; Amplify doesn't keep it, and later runs ignore it. Pass it with
    TF_VAR_amplify_github_access_token.
  EOT
}

locals {
  amplify_api_origin = "https://staging.climatewatchdata.org"
}

# Password for every preview (user name "climatewatch"); read it with
# `terraform output -raw amplify_previews_password`. To change it, change the date
# in keepers (see the lifecycle block in aws_amplify_app below).
resource "random_password" "amplify_previews" {
  length  = 24
  special = false

  keepers = {
    rotated = "2026-12-21"
  }
}

resource "aws_amplify_app" "climatewatch" {
  # access_token is left unset (null) when no token is given: the provider rejects
  # an empty string, even though lifecycle.ignore_changes below means it isn't used.
  name         = var.project_name
  repository   = "https://github.com/ClimateWatch-Vizzuality/climate-watch"
  access_token = var.amplify_github_access_token == "" ? null : var.amplify_github_access_token

  enable_basic_auth      = true
  basic_auth_credentials = base64encode("climatewatch:${random_password.amplify_previews.result}")

  # Only the branches added below get sites; no automatic branches.
  enable_auto_branch_creation = false
  enable_branch_auto_build    = true

  # Build settings for bin/build-static. They end up in the public JS bundle, so
  # nothing here may be secret. Values match staging's .env.
  environment_variables = {
    CW_API                                 = "/api/v1"
    ESP_API                                = "https://data.emissionspathways.org/api/v1"
    GFW_API                                = "https://api.resourcewatch.org"
    S3_BUCKET_NAME                         = "wri-sites"
    CW_FILES_PREFIX                        = "climatewatch.org/staging.climatewatch.org/climate-watch/"
    USER_SURVEY_SPREADSHEET_URL            = "https://script.google.com/macros/s/AKfycbzgN1G9IdLYO3KqlTC4gzBxR1UTX5bYXu1qRaiRn1oD9qoaq6s/exec"
    FEATURE_POP_UP                         = "false"
    FEATURE_WEB_TOUR                       = "true"
    FEATURE_ENHANCEMENT_CHANGES            = "true"
    FEATURE_SHOW_LTS_SUMMARY               = "false"
    FEATURE_COUNTRY_CHANGES                = "true"
    FEATURE_SHOW_COUNTRY_LAWS_AND_POLICIES = "false"
    FEATURE_DYNAMIC_ZIP                    = "true"
  }

  # Rewrite rules, applied in order. bin/serve-static copies them for local testing.
  # The API, proxied so requests stay same-origin (cookies and relative /api/v1 paths work).
  custom_rule {
    source = "/api/<*>"
    target = "${local.amplify_api_origin}/api/<*>"
    status = "200"
  }

  # The Rails admin isn't part of the front end: send it to staging.
  custom_rule {
    source = "/admin"
    target = "${local.amplify_api_origin}/admin"
    status = "302"
  }

  custom_rule {
    source = "/admin/<*>"
    target = "${local.amplify_api_origin}/admin/<*>"
    status = "302"
  }

  # Every path that isn't a file gets index.html, for the app's client-side routes.
  custom_rule {
    source = "</^[^.]+$|\\.(?!(css|gif|ico|jpg|jpeg|js|png|txt|svg|woff|woff2|ttf|eot|otf|map|json|webp|xml|html|pdf|csv|zip|mp4)$)([^.]+$)/>"
    target = "/index.html"
    status = "200"
  }

  tags = local.tags

  lifecycle {
    # The token is only needed to create the app. Amplify stores the basic-auth
    # credentials in a transformed form, so every plan would show them as changed.
    # To change the preview password: change the date in random_password's keepers,
    # remove basic_auth_credentials from this list, plan and apply, then put it back
    # (the next plan should show no changes).
    ignore_changes = [access_token, basic_auth_credentials]
  }
}

# Builds develop on every push, and each pull request into develop. Amplify links a
# pull request's preview from the pull request and deletes it when the pull request
# closes. Each open pull request counts toward Amplify's limit of 50 branches per app.
resource "aws_amplify_branch" "develop" {
  app_id      = aws_amplify_app.climatewatch.id
  branch_name = "develop"

  enable_auto_build           = true
  enable_pull_request_preview = true

  tags = local.tags
}

output "amplify_develop_url" {
  value       = "https://${aws_amplify_branch.develop.branch_name}.${aws_amplify_app.climatewatch.default_domain}"
  description = "Preview of develop; pull request previews are linked from each pull request"
}

output "amplify_previews_password" {
  value       = random_password.amplify_previews.result
  sensitive   = true
  description = "Password for the previews (user name: climatewatch)"
}
