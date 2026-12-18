require "zlib"

module ParticipantName
  MARKS = %w[🦊 🐼 🐨 🦁 🐯 🐸 🦉 🦄 🐙 🦋 🐢 🐬 🦜 🐝 🦔 🐧 🐰 🐻 🐱 🦝 🦕 🐞 🦘 🦈 🦅 🦢 🐠 🐊].freeze
  PER_LIST_LIMIT = 200
  ATTEMPTS = 3

  module_function

  def resolve(list, device_id:, requested:)
    return requested if requested.blank? || device_id.blank?

    ATTEMPTS.times do
      return assign(list, device_id, requested)
    rescue ActiveRecord::RecordNotUnique
      next
    end
    requested
  end

  def assign(list, device_id, requested)
    participant = list.list_participants.find_by(device_id: device_id)
    return participant.name if participant&.requested_name == requested
    name = available_name(list, requested, device_id, participant)
    return name if participant.nil? && list.list_participants.count >= PER_LIST_LIMIT

    ListParticipant.transaction(requires_new: true) do
      if participant
        participant.update!(requested_name: requested, name: name)
      else
        list.list_participants.create!(device_id: device_id, requested_name: requested, name: name)
      end
    end
    name
  end

  def available_name(list, requested, device_id, participant)
    taken = list.list_participants.where.not(id: participant&.id).pluck(:name).to_set { |name| name.downcase }
    return requested unless taken.include?(requested.downcase)

    marks = MARKS.rotate(Zlib.crc32(device_id) % MARKS.size)
    marks.each do |mark|
      candidate = marked(requested, mark)
      return candidate unless taken.include?(candidate.downcase)
    end
    marks.product(marks).each do |pair|
      candidate = marked(requested, pair.join)
      return candidate unless taken.include?(candidate.downcase)
    end
    marked(requested, marks.first(3).join)
  end

  def marked(requested, mark)
    base = requested.grapheme_clusters
    base.pop while base.any? && "#{base.join.strip} #{mark}".length > ListItem::AUTHOR_NAME_LIMIT
    "#{base.join.strip} #{mark}".strip
  end

  private_class_method :assign, :available_name, :marked
end
