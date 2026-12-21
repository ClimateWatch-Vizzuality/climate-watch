module ApplicationHelper
  def geolocation_meta_tag
    tag('meta', name: 'cw-user-country', content: user_country)
  end

  private

  # Behind CloudFront, request.remote_ip is the CloudFront server that connected to the load
  # balancer, not the visitor. CloudFront works out the visitor's country itself and sends it
  # in this header, so use that when it's there.
  def user_country
    request.headers['CloudFront-Viewer-Country'].presence || GeolocationService.call(request.remote_ip)
  end
end
