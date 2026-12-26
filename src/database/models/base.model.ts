import { Model } from 'objection'

export class BaseModel extends Model {
    declare readonly id: string
    declare createdAt: Date
    declare updatedAt: Date
}
