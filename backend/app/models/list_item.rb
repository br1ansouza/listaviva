class ListItem < ApplicationRecord
  METADATA_BYTE_LIMIT = 2_000
  AUTHOR_NAME_LIMIT = 15
  PER_LIST_LIMIT = 230
  BLOCK_KINDS = %w[note section].freeze

  belongs_to :list, touch: true

  validates :content, presence: true, length: { maximum: 500 }
  validates :position, numericality: { only_integer: true, greater_than_or_equal_to: 0, less_than_or_equal_to: 2_147_483_647 }
  validates :content,
    uniqueness: { scope: :list_id, case_sensitive: false, message: "ja esta na lista" },
    allow_blank: true
  validates :updated_by_device_id, length: { maximum: 64 }, allow_nil: true
  validates :created_by_device_id, length: { maximum: 64 }, allow_nil: true
  validates :updated_by_name, length: { maximum: AUTHOR_NAME_LIMIT }, allow_nil: true
  validates :created_by_name, length: { maximum: AUTHOR_NAME_LIMIT }, allow_nil: true
  validate :metadata_within_limit
  validate :shopping_values_valid

  before_validation :normalize_content
  before_validation :assign_position, on: :create

  private

  def normalize_content
    return if content.nil?

    self.content = content.gsub(/[[:space:]]+/, " ").strip
  end

  def assign_position
    return if position.present? && position.positive?

    self.position = (list&.list_items&.maximum(:position) || 0) + 1
  end

  def metadata_within_limit
    return if metadata.blank?

    errors.add(:metadata, "excede o tamanho maximo") if metadata.to_json.bytesize > METADATA_BYTE_LIMIT
  end

  def shopping_values_valid
    return if metadata.nil?
    unless metadata.is_a?(Hash)
      errors.add(:metadata, "deve ser um objeto")
      return
    end

    if metadata.key?("kind") && !BLOCK_KINDS.include?(metadata["kind"])
      errors.add(:metadata, "tipo de bloco invalido")
    end

    quantity = metadata["quantity_millis"]
    price = metadata["unit_price_cents"]
    if metadata.key?("quantity_millis") && !(quantity.is_a?(Integer) && quantity.between?(1, 9_999_999))
      errors.add(:metadata, "quantidade invalida")
    end
    if !price.nil? && !(price.is_a?(Integer) && price.between?(0, 99_999_999))
      errors.add(:metadata, "preco invalido")
    end
  end
end
