require "stringio"

class RequestLimits
  MAX_BODY_BYTES = 32_768

  def initialize(app)
    @app = app
  end

  def call(env)
    return too_large if env["CONTENT_LENGTH"].to_i > MAX_BODY_BYTES

    body = env["rack.input"]&.read(MAX_BODY_BYTES + 1).to_s
    return too_large if body.bytesize > MAX_BODY_BYTES

    env["rack.input"] = StringIO.new(body)

    @app.call(env)
  end

  private

  def too_large
    [ 413, { "content-type" => "application/json", "cache-control" => "no-store" }, [ '{"error":"requisicao_muito_grande"}' ] ]
  end
end
