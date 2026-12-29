# Database

The application needs to store data locally in order to be able to work offline.

The application uses a local indexedDB database to store the data. The database logics and tables are located at `src/app/core/store`.

The database is used to store the data for the application.

## Dexie

The application uses [Dexie](https://dexie.org/) as a wrapper for the indexedDB database.

Dexie makes it easier to work with IndexedDB by providing a cleaner syntax and additional features like complex indexing, live queries, and observable data.

## Database Tables

The database has the following tables:

- `config`: stores the application configuration
- `data`: stores the application data

## Data versioning

The local database schema (Dexie version) is distinct from the data model version written in exported `.clst` / `.stsd` / `.stsec` files and stored in `data_version`. See [data versioning and migrations](data_versioning.md) before changing the shape of a `Study` or a `Section`, or before adding a Dexie `upgrade()`.
