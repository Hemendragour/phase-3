 ```
.PHONY: all install start dev test lint format build docker kafka migrate seed clean

all: install build

install:
	npm install

start:
	npm run start

dev:
	npm run dev

test:
	npm run test

lint:
	npm run lint

format:
	npm run format

build:
	npm run build

docker:
	npm run docker:build

kafka:
	npm run kafka:start

migrate:
	npm run migrate:run

seed:
	npm run seed:dev

clean:
	rm -rf node_modules coverage logs
 