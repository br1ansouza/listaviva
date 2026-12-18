require "websocket/driver"

module WebsocketMessageLimit
  MAX_BYTES = 32_768

  def rack(socket, options = {})
    super(socket, { max_length: MAX_BYTES }.merge(options))
  end
end

WebSocket::Driver.singleton_class.prepend(WebsocketMessageLimit)
