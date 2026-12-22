-- WITHOUT ROWID se añadió a mano porque Drizzle no lo genera. La clave primaria pasa a ser la
-- propia tabla, así que cada fila cuesta una escritura en D1 en vez de dos (tabla + índice).
CREATE TABLE `grid_daily` (
	`date` text PRIMARY KEY NOT NULL,
	`reservoir_pct` real,
	`reservoir_kwh` real,
	`inflow_pct` real,
	`inflow_kwh` real,
	`price_cop_kwh` real,
	`scarcity_price_cop_kwh` real,
	`demand_kwh` real
) WITHOUT ROWID;
--> statement-breakpoint
CREATE TABLE `price_hourly` (
	`date` text NOT NULL,
	`hour` integer NOT NULL,
	`price_cop_kwh` real NOT NULL,
	PRIMARY KEY(`date`, `hour`)
) WITHOUT ROWID;
