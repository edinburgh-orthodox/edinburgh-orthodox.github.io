HUGO ?= hugo
PAGEFIND ?= npx -y pagefind@1.6.0
SITE := edinburgh-orthodox
PUBLIC := $(SITE)/public

.DEFAULT_GOAL := preview

.PHONY: site build preview clean

site:
	$(HUGO) --source $(SITE) --minify --cleanDestinationDir

build: site
	$(PAGEFIND) --site $(PUBLIC)

preview: site
	$(PAGEFIND) --site $(PUBLIC) --serve

clean:
	rm -rf $(PUBLIC)
