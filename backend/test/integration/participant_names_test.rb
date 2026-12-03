require "test_helper"

class ParticipantNamesTest < ActionDispatch::IntegrationTest
  setup do
    @creator = new_device
    @guest = new_device
    @list = create_shared_list(@creator)
  end

  test "o primeiro fica com o nome e o segundo ganha uma marca" do
    get api_list_path(@list), headers: api_headers(@creator, name: "Brian")
    assert_equal "Brian", json["your_name"]

    get shared_api_lists_path, headers: api_headers(@guest, token: @list.share_token, name: "brian")
    marked = json["your_name"]

    assert_match(/\Abrian \S+\z/, marked)
    assert_includes ParticipantName::MARKS, marked.split.last
    assert_operator marked.length, :<=, ListItem::AUTHOR_NAME_LIMIT
  end

  test "o nome marcado assina os itens e continua o mesmo nas proximas chamadas" do
    get api_list_path(@list), headers: api_headers(@creator, name: "Brian")
    guest_headers = api_headers(@guest, token: @list.share_token, name: "Brian")
    get shared_api_lists_path, headers: guest_headers
    marked = json["your_name"]

    post api_list_items_path(@list), params: { item: { content: "Gelo" } }, headers: guest_headers, as: :json
    assert_equal marked, json["created_by_name"]

    get shared_api_lists_path, headers: guest_headers
    assert_equal marked, json["your_name"]
    assert_equal 2, @list.list_participants.count
  end

  test "trocar de nome libera o antigo e nomes longos continuam no limite" do
    get api_list_path(@list), headers: api_headers(@creator, name: "Brian")
    get api_list_path(@list), headers: api_headers(@creator, name: "Souza")
    get shared_api_lists_path, headers: api_headers(@guest, token: @list.share_token, name: "Brian")
    assert_equal "Brian", json["your_name"]

    long = "Maximiliano Jr."
    get api_list_path(@list), headers: api_headers(@creator, name: long)
    get shared_api_lists_path, headers: api_headers(@guest, token: @list.share_token, name: long)
    assert_operator json["your_name"].length, :<=, ListItem::AUTHOR_NAME_LIMIT
    refute_equal long, json["your_name"]
  end

  test "sem nome nao registra participante e listas diferentes nao disputam nomes" do
    get api_list_path(@list), headers: api_headers(@creator)
    assert_nil json["your_name"]
    assert_equal 0, @list.list_participants.count

    other = create_shared_list(new_device)
    get api_list_path(@list), headers: api_headers(@creator, name: "Brian")
    get shared_api_lists_path, headers: api_headers(@guest, token: other.share_token, name: "Brian")
    assert_equal "Brian", json["your_name"]
  end
end
