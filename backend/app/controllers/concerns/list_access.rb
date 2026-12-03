module ListAccess
  extend ActiveSupport::Concern

  private

  def authorize_access!(list)
    return if list.accessible_with?(device_id: device_id, share_token: share_token)

    render_not_found
  end

  def participant_name(list)
    @participant_name ||= ParticipantName.resolve(list, device_id: device_id, requested: device_name)
  end
end
