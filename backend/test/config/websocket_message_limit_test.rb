require "test_helper"
require "websocket/driver"

class WebsocketMessageLimitTest < ActiveSupport::TestCase
  class FakeSocket
    attr_reader :env, :url

    def initialize
      @url = "ws://localhost/cable"
      @env = Rack::MockRequest.env_for(
        "/cable",
        "HTTP_CONNECTION" => "Upgrade",
        "HTTP_UPGRADE" => "websocket",
        "HTTP_SEC_WEBSOCKET_KEY" => "dGhlIHNhbXBsZSBub25jZQ==",
        "HTTP_SEC_WEBSOCKET_VERSION" => "13"
      )
    end

    def write(_data)
    end
  end

  setup do
    @driver = WebSocket::Driver.rack(FakeSocket.new, protocols: ActionCable::INTERNAL[:protocols])
    @messages = []
    @closes = []
    @driver.on(:message) { |event| @messages << event.data }
    @driver.on(:close) { |event| @closes << event.code }
    @driver.start
  end

  test "mensagem dentro do limite chega ao canal" do
    @driver.parse(text_frame("a" * 1_000))

    assert_equal [ "a" * 1_000 ], @messages
    assert_empty @closes
  end

  test "mensagem acima do limite fecha a conexao sem ser entregue" do
    @driver.parse(text_frame("a" * 40_000))

    assert_empty @messages
    assert_equal [ 1009 ], @closes
  end

  private

  def text_frame(payload)
    mask = [ 1, 2, 3, 4 ]
    masked = payload.bytes.each_with_index.map { |byte, index| byte ^ mask[index % 4] }
    ([ 0x81, 0xFE, payload.bytesize >> 8, payload.bytesize & 0xFF ] + mask + masked).pack("C*")
  end
end
