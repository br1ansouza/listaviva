class ListParticipant < ApplicationRecord
  belongs_to :list

  validates :device_id, presence: true, length: { maximum: 64 }
  validates :requested_name, presence: true, length: { maximum: 64 }
  validates :name, presence: true, length: { maximum: 64 }
end
