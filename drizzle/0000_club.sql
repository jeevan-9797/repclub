CREATE TABLE users(id INTEGER PRIMARY KEY CHECK(id BETWEEN 1 AND 4), identity TEXT UNIQUE NOT NULL, name TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE entries(id INTEGER PRIMARY KEY AUTOINCREMENT,user INTEGER NOT NULL REFERENCES users(id),kind TEXT NOT NULL,body TEXT NOT NULL,media TEXT,mime TEXT,created INTEGER NOT NULL);
--> statement-breakpoint
CREATE UNIQUE INDEX one_plan ON entries(user) WHERE kind='plan';
--> statement-breakpoint
CREATE INDEX by_member ON entries(user,kind,created);
