require "test_helper"

class RackAttackTest < ActiveSupport::TestCase
  test "handshake do cable conta no limite em qualquer caminho que o mount atende" do
    [ "/cable", "/cable/", "/cable/qualquer" ].each do |path|
      assert_equal "203.0.113.7", throttle_key("cable/connect", path), path
    end
  end

  test "caminho fora do cable nao conta no limite do handshake" do
    [ "/cablex", "/api/lists", "/up" ].each do |path|
      assert_nil throttle_key("cable/connect", path), path
    end
  end

  private

  def throttle_key(name, path)
    env = Rack::MockRequest.env_for(path, "action_dispatch.remote_ip" => "203.0.113.7")
    Rack::Attack.throttles.fetch(name).block.call(Rack::Attack::Request.new(env)).presence
  end
end
