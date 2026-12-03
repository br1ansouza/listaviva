class CreateListParticipants < ActiveRecord::Migration[8.1]
  def change
    create_table :list_participants, id: :uuid, default: -> { "gen_random_uuid()" } do |t|
      t.references :list, type: :uuid, null: false, foreign_key: { on_delete: :cascade }, index: false
      t.string :device_id, null: false
      t.string :requested_name, null: false
      t.string :name, null: false
      t.timestamps
    end

    add_index :list_participants, [ :list_id, :device_id ], unique: true
    add_index :list_participants, "list_id, lower(name)", unique: true, name: "index_list_participants_on_list_id_and_lower_name"
  end
end
