import { PGlite, types } from '@electric-sql/pglite'
import { Injectable, type OnModuleDestroy } from '@nestjs/common'
import { type Knex, knex } from 'knex'
import ClientPgLite from 'knex-pglite'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Model, knexSnakeCaseMappers } from 'objection'

// PGlite is a single session: inside a transaction, every query must use its `trx` or it waits forever.
@Injectable()
export class DatabaseConnection implements OnModuleDestroy {
    private pglite?: PGlite
    private connection?: Knex

    async connect(): Promise<Knex> {
        // DATE columns stay YYYY-MM-DD strings, never JS Dates in the machine timezone.
        const pglite: PGlite = await PGlite.create({ parsers: { [types.DATE]: (value: string): string => value } })

        await pglite.exec(readFileSync(join(__dirname, 'schema.sql'), 'utf8'))

        const connection: Knex = knex({
            client: ClientPgLite,
            dialect: 'postgres',
            connection: ((): object => ({ pglite })) as unknown as Knex.StaticConnectionConfig,
            ...knexSnakeCaseMappers()
        })

        Model.knex(connection)

        this.pglite = pglite
        this.connection = connection

        return connection
    }

    async onModuleDestroy(): Promise<void> {
        await this.connection?.destroy()

        if (this.pglite && !this.pglite.closed) {
            await this.pglite.close()
        }
    }
}
