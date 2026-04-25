INSERT INTO connections (name, type, config) VALUES
  ('pg_source',    'postgresql', '{"dsn": "postgresql://davy:davy@localhost:5433/source_db"}'),
  ('mysql_target', 'mysql',      '{"host": "localhost", "port": 3306, "user": "davy", "password": "davy", "database": "target_db"}');
