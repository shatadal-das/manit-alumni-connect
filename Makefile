.DEFAULT_GOAL := help

.PHONY: help up down logs ps db-up dev dev-backend dev-frontend build build-backend build-frontend \
        test vet tidy install db-create db-reset db-shell clean

help: ## Show available commands
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}'

up: ## Build and start postgres, backend, and frontend via Docker Compose
	docker compose up -d --build

down: ## Stop Docker Compose stack
	docker compose down

logs: ## Follow Docker Compose logs
	docker compose logs -f

ps: ## Show Docker Compose container status
	docker compose ps

db-up: ## Start only PostgreSQL container
	docker compose up -d postgres

dev: ## Run backend and frontend dev servers concurrently
	@trap 'kill 0' EXIT; \
		$(MAKE) dev-backend & \
		$(MAKE) dev-frontend & \
		wait

dev-backend: ## Run Go backend server
	go -C backend run ./cmd/server

dev-frontend: ## Run Vite frontend dev server
	npm --prefix frontend run dev

build: build-backend build-frontend ## Build backend and frontend

build-backend: ## Build Go backend binary
	go -C backend build -o bin/server ./cmd/server

build-frontend: ## Typecheck and build frontend bundle
	npm --prefix frontend run build

test: ## Run Go backend unit tests
	go -C backend test -v ./...

vet: ## Run go vet on backend
	go -C backend vet ./...

tidy: ## Tidy Go module dependencies
	go -C backend mod tidy

install: ## Install backend and frontend dependencies
	go -C backend mod download
	npm --prefix frontend install

db-create: ## Create PostgreSQL database from backend/.env
	@set -a && . ./backend/.env && set +a && \
		psql "$${DATABASE_URL%/*}/postgres" -tc "SELECT 1 FROM pg_database WHERE datname = 'manit_connect'" | grep -q 1 || \
		psql "$${DATABASE_URL%/*}/postgres" -c "CREATE DATABASE manit_connect;"

db-reset: ## Drop and recreate public schema (auto-migrates on backend start)
	@set -a && . ./backend/.env && set +a && \
		psql "$$DATABASE_URL" -v ON_ERROR_STOP=1 -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"

db-shell: ## Open psql shell using DATABASE_URL
	@set -a && . ./backend/.env && set +a && psql "$$DATABASE_URL"

clean: ## Remove build artifacts
	rm -rf backend/bin frontend/dist
