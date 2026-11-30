# Atajos para los servicios de docker-compose.yml. Ejecuta `make` para ver la lista.

COMPOSE := docker compose

.DEFAULT_GOAL := help
.PHONY: help up down build restart db logs logs-db ps sh psql reset

help: ## Muestra esta ayuda
	@awk -F':.*## ' '/^[a-z-]+:.*## / {printf "  make %-10s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

up: ## Levanta la base de datos y la API
	$(COMPOSE) up -d

down: ## Baja los servicios (conserva los datos)
	$(COMPOSE) down

build: ## Reconstruye la API y levanta todo (úsalo al cambiar código)
	$(COMPOSE) up -d --build

restart: ## Reinicia los servicios sin reconstruir
	$(COMPOSE) restart

db: ## Levanta solo la base de datos (para usar pnpm start:dev)
	$(COMPOSE) up -d db

logs: ## Sigue los logs de la API
	$(COMPOSE) logs -f --tail=100 api

logs-db: ## Sigue los logs de la base de datos
	$(COMPOSE) logs -f --tail=100 db

ps: ## Estado de los servicios
	$(COMPOSE) ps

sh: ## Abre una terminal dentro de la API
	$(COMPOSE) exec api sh

psql: ## Abre la consola de PostgreSQL
	$(COMPOSE) exec db sh -c 'psql -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"'

reset: ## Baja todo y BORRA la base de datos y las imágenes (pide confirmación)
	@printf "Se borrarán la base de datos y las imágenes. Escribe si para continuar: "; \
	read r; [ "$$r" = "si" ] || { echo "Cancelado"; exit 1; }; \
	$(COMPOSE) down -v
