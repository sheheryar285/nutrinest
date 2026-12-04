-- Runs once, the first time the PostgreSQL container initialises its data volume.
-- The automated test suite uses this separate database so tests never touch dev data.
CREATE DATABASE nutrinest_test OWNER nutrinest;
