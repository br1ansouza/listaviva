class ListCreation
  class LimitReached < StandardError
    attr_reader :oldest

    def initialize(oldest)
      @oldest = oldest
      super("limite_de_listas")
    end
  end

  STARTER_ITEMS_LIMIT = 60

  def self.call(attributes, device_id:, replacement_id: nil, replacement_version: nil, items: [], author_name: nil)
    List.transaction do
      lock_key = Digest::SHA256.digest("listaviva/lists/#{device_id}").unpack1("q>")
      List.connection.exec_query("SELECT pg_advisory_xact_lock($1::bigint)", "Lock list quota", [ lock_key ])
      owned = List.created_by(device_id)
      replaced = nil

      if owned.count >= List::DEVICE_LIMIT
        oldest = owned.order(:created_at, :id).lock.first!
        unless replacement_id == oldest.id && replacement_version == oldest.updated_at.iso8601(6)
          raise LimitReached.new(oldest)
        end

        replaced = oldest
        replaced.destroy!
      end

      list = List.create!(attributes.merge(creator_device_id: device_id))
      items.first(STARTER_ITEMS_LIMIT).each do |item|
        list.list_items.create!(
          content: item[:content],
          metadata: item[:metadata].presence,
          created_by_device_id: device_id,
          updated_by_device_id: device_id,
          created_by_name: author_name,
          updated_by_name: author_name,
        )
      end
      [ list, replaced ]
    end
  end
end
