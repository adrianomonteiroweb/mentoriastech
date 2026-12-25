import { getTableColumns, getTableName, type SQL, type Table } from "drizzle-orm"
import { PgDialect } from "drizzle-orm/pg-core"

type Row = Record<string, unknown>

const COMPARE: Record<string, (value: string | number, expected: string | number) => boolean> = {
  "=": (value, expected) => value === expected,
  "<>": (value, expected) => value !== expected,
  "<=": (value, expected) => value <= expected,
  ">": (value, expected) => value > expected,
  ">=": (value, expected) => value >= expected,
}

/** O Drizzle envia datas como texto ISO. */
const comparable = (value: unknown) =>
  (value instanceof Date ? value.toISOString() : value) as string | number

const dialect = new PgDialect()

/**
 * Banco em memória para testar rotas com as condições reais do Drizzle: o WHERE é
 * convertido em SQL e avaliado, então esquecer um filtro de dono faz o teste falhar.
 * Cobre só o que estas rotas usam: comparações, IN e IS NULL ligados por AND.
 */
function createFakeDb() {
  const tables = new Map<string, Row[]>()
  const rowsOf = (table: Table) => {
    const name = getTableName(table)
    if (!tables.has(name)) tables.set(name, [])
    return tables.get(name)!
  }

  function matcher(table: Table, where: SQL | undefined) {
    if (!where) return () => true
    const query = dialect.sqlToQuery(where)
    const keyByColumn = new Map(
      Object.entries(getTableColumns(table)).map(([key, column]) => [column.name, key]),
    )
    const checks: ((row: Row) => boolean)[] = []
    const rest = query.sql
      .replace(/\("\w+"\."(\w+)" is null or "\w+"\."\1" = \$\d+\)/g, (_match, column) => {
        checks.push((row) => !row[keyByColumn.get(column)!])
        return ""
      })
      .replace(/"\w+"\."(\w+)" in \(([^)]*)\)/g, (_match, column, list: string) => {
        const allowed = Array.from(list.matchAll(/\$(\d+)/g), ([, n]) => query.params[Number(n) - 1])
        checks.push((row) => allowed.includes(row[keyByColumn.get(column)!]))
        return ""
      })
      .replace(/"\w+"\."(\w+)" is null/g, (_match, column) => {
        checks.push((row) => row[keyByColumn.get(column)!] == null)
        return ""
      })
      .replace(/"\w+"\."(\w+)" (=|<>|<=|>=|>) \$(\d+)/g, (_match, column, operator, index) => {
        const expected = comparable(query.params[Number(index) - 1])
        checks.push((row) => {
          const value = row[keyByColumn.get(column)!]
          // Como no SQL, NULL nunca satisfaz uma comparação.
          return value != null && COMPARE[operator](comparable(value), expected)
        })
        return ""
      })
    if (rest.replace(/[()\s]|and/g, "") !== "") {
      throw new Error(`WHERE não suportado pelo fake: ${query.sql}`)
    }
    return (row: Row) => checks.every((check) => check(row))
  }

  function thenable(run: () => Row[]) {
    const builder = {
      orderBy: () => builder,
      limit: (max: number) => thenable(() => run().slice(0, max)),
      returning: () => thenable(run),
      onConflictDoNothing: () => builder,
      // Os testes só gravam uma vez por chave.
      onConflictDoUpdate: () => builder,
      then: (resolve: (rows: Row[]) => unknown, reject?: (error: unknown) => unknown) =>
        Promise.resolve().then(run).then(resolve, reject),
    }
    return builder
  }

  const db = {
    select: (fields?: Row) => ({
      from: (table: Table) => {
        const query = (where?: SQL) =>
          thenable(() => {
            const found = rowsOf(table).filter(matcher(table, where))
            // count() é a única agregação usada.
            if (fields && "total" in fields) return [{ total: found.length }]
            if (fields && "last" in fields) {
              return [{ last: Math.max(0, ...found.map((row) => Number(row.sortOrder))) }]
            }
            if (!fields) return found.map((row) => ({ ...row }))
            return found.map((row) =>
              Object.fromEntries(
                // A chave pode ter outro nome que a coluna: { name: profiles.fullName }.
                Object.entries(fields).map(([key, column]) => [
                  key,
                  row[Object.entries(getTableColumns(table)).find(([, c]) => c === column)?.[0] ?? key],
                ]),
              ),
            )
          })
        return Object.assign(query(), { where: query })
      },
    }),
    insert: (table: Table) => ({
      values: (value: Row) =>
        thenable(() => {
          const row = { id: crypto.randomUUID(), createdAt: new Date(), ...value }
          rowsOf(table).push(row)
          return [row]
        }),
    }),
    delete: (table: Table) => ({
      where: (where: SQL) =>
        thenable(() => {
          const rows = rowsOf(table)
          const removed = rows.filter(matcher(table, where))
          tables.set(getTableName(table), rows.filter((row) => !removed.includes(row)))
          return removed
        }),
    }),
    update: (table: Table) => ({
      set: (patch: Row) => ({
        where: (where: SQL) =>
          thenable(() => {
            const found = rowsOf(table).filter(matcher(table, where))
            for (const row of found) Object.assign(row, patch)
            return found
          }),
      }),
    }),
  }

  return {
    db,
    reset: () => tables.clear(),
    seed: (table: Table, rows: Row[]) => rowsOf(table).push(...rows),
    rows: (table: Table) => rowsOf(table),
  }
}

/** Instância do arquivo de teste (cada arquivo do Vitest tem a sua). */
export const fake = createFakeDb()

/** PDF mínimo: a validação do upload confere a assinatura do arquivo. */
export function pdfFile(name = "curriculo.pdf", size?: number) {
  const header = "%PDF-1.4\n"
  return new File([header + " ".repeat(Math.max(0, (size ?? 0) - header.length))], name, {
    type: "application/pdf",
  })
}
