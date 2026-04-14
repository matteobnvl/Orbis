.PHONY: install install-api install-game \
        dev dev-api dev-game \
        build build-api build-game \
        db db-up db-down db-logs db-reset mail-ui \
        test lint clean help

# ─── Setup ────────────────────────────────────────────────────────────────────

install: install-api install-game ## Install all dependencies

install-api: ## Install API dependencies
	cd api/sources && npm install

install-game: ## Install game dependencies
	cd game/sources && npm install

# ─── Database ─────────────────────────────────────────────────────────────────

db: db-up ## Alias → db-up

db-up: ## Start PostgreSQL + Mailpit containers
	docker compose up -d db mailpit

db-down: ## Stop all containers
	docker compose down

db-logs: ## Stream PostgreSQL logs
	docker compose logs -f db

db-reset: ## Destroy volume and restart PostgreSQL (data loss!)
	docker compose down -v
	docker compose up -d db mailpit

mail-ui: ## Open Mailpit web UI (http://localhost:8025)
	open http://localhost:8025

# ─── Development ──────────────────────────────────────────────────────────────

dev: db-up  ## Start DB then run API + game dev servers in parallel
	make -j2 dev-api dev-game

dev-api: ## Run API in watch mode (http://localhost:3000)
	cd api/sources && npm run start:dev

dev-game: ## Run game dev server (http://localhost:8080)
	cd game/sources && npm run dev-nolog

# ─── Build ────────────────────────────────────────────────────────────────────

build: build-api build-game ## Build both projects for production

build-api: ## Build API
	cd api/sources && npm run build

build-game: ## Build game
	cd game/sources && npm run build-nolog

# ─── Test & Lint ──────────────────────────────────────────────────────────────

test: ## Run API tests
	cd api/sources && npm run test

test-cov: ## Run API tests with coverage
	cd api/sources && npm run test:cov

lint: ## Lint API source
	cd api/sources && npm run lint

# ─── Misc ─────────────────────────────────────────────────────────────────────

clean: ## Remove node_modules and build artifacts
	rm -rf api/sources/node_modules api/sources/dist
	rm -rf game/node_modules game/dist

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}'

.DEFAULT_GOAL := help