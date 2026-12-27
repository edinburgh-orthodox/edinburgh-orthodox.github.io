HUGO ?= hugo
NODE ?= node
SITE := edinburgh-orthodox
PUBLIC := $(SITE)/public
SEARCH_DOCS := scripts/build-search-documents.mjs
SERVE := scripts/serve.mjs

.DEFAULT_GOAL := preview

.PHONY: site search build preview clean

site:
	$(HUGO) --source $(SITE) --minify --cleanDestinationDir

search:
	$(NODE) $(SEARCH_DOCS) $(PUBLIC)

build: site search

preview: build
	$(NODE) $(SERVE) $(PUBLIC) 1414

clean:
	rm -rf $(PUBLIC)
