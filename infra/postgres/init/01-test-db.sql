CREATE DATABASE wayicar_test OWNER wayicar;
\connect wayicar
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS citext;
\connect wayicar_test
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS citext;
CREATE DATABASE wayicar_device OWNER wayicar;
\connect wayicar_device
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS citext;
