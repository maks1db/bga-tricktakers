BGA_PY         := $(HOME)/.bga-tools/venv/bin/python
BGA_SFTP       := misc/bga_sftp.py
BGA_REMOTE_DIR := /tricktakers

DEPLOY_ROOT   := dbmodel.sql $(wildcard gameinfos.jsonc gameinfos.inc.php stats.json stats.jsonc gameoptions.json gameoptions.jsonc gamepreferences.json gamepreferences.jsonc)
DEPLOY_PHP    := $(wildcard modules/php/*.php)
DEPLOY_STATES := $(wildcard modules/php/States/*.php)
DEPLOY_JS     := $(wildcard modules/js/*.js)
DEPLOY_IMG    := $(wildcard img/*)

.PHONY: check deploy

check:
	@for f in $(DEPLOY_PHP) $(DEPLOY_STATES); do php -l "$$f" || exit 1; done
	@for f in $(DEPLOY_JS); do node --check "$$f" || exit 1; done
	@echo "OK: PHP и JS"

deploy: check
	$(BGA_PY) $(BGA_SFTP) put $(DEPLOY_ROOT) $(BGA_REMOTE_DIR)/
	$(BGA_PY) $(BGA_SFTP) put tricktakers.css $(BGA_REMOTE_DIR)/
	$(BGA_PY) $(BGA_SFTP) put $(DEPLOY_PHP) $(BGA_REMOTE_DIR)/modules/php/
	$(BGA_PY) $(BGA_SFTP) put $(DEPLOY_STATES) $(BGA_REMOTE_DIR)/modules/php/States/
	$(BGA_PY) $(BGA_SFTP) put $(DEPLOY_JS) $(BGA_REMOTE_DIR)/modules/js/
	$(if $(DEPLOY_IMG),$(BGA_PY) $(BGA_SFTP) put $(DEPLOY_IMG) $(BGA_REMOTE_DIR)/img/,@echo "OK: изображения не требуются")
	@echo "OK: файлы загружены"
