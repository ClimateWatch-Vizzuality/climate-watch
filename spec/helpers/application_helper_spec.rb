require 'rails_helper'

RSpec.describe ApplicationHelper, type: :helper do
  describe '#geolocation_meta_tag' do
    # 81.2.69.142 is GB in the MaxMind test database (see geolocation_service_spec.rb)
    before { helper.request.remote_addr = '81.2.69.142' }

    it "uses the country of the visitor's IP address" do
      expect(helper.geolocation_meta_tag).to eq('<meta name="cw-user-country" content="GB" />')
    end

    it 'prefers the country CloudFront sends' do
      helper.request.headers['CloudFront-Viewer-Country'] = 'IN'

      expect(helper.geolocation_meta_tag).to eq('<meta name="cw-user-country" content="IN" />')
    end

    it "falls back to the IP address when CloudFront's header is empty" do
      helper.request.headers['CloudFront-Viewer-Country'] = ''

      expect(helper.geolocation_meta_tag).to eq('<meta name="cw-user-country" content="GB" />')
    end
  end
end
