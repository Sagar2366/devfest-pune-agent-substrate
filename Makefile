# Local (SIMULATED) runs need only Node.js 18+. GKE targets need the tools in README.md.
.PHONY: quest-local quest-bots fleet-local check
quest-local:            ## DevFest Quest, simulated, on :8080
	cd quest && TRANSPORT=mock PORT=8080 node game/server.js
quest-bots:             ## 200 simulated players who keep going on missions
	curl -s -XPOST 'localhost:8080/api/admin/bots?n=200&token=devfest'; echo
	curl -s -XPOST 'localhost:8080/api/admin/bot-life?on=1&token=devfest'; echo
fleet-local:            ## Fleet demo, simulated, on :8081
	cd fleet && TRANSPORT=mock PORT=8081 node driver/server.js
check:                  ## syntax-check everything
	for f in quest/actor/*.js quest/game/*.js quest/game/public/world.js quest/game/public/sprites.js fleet/actor/*.js fleet/driver/*.js; do node --check $$f || exit 1; done
	for f in quest/scripts/*.sh fleet/scripts/*.sh starter/*.sh; do bash -n $$f || exit 1; done
	@echo all good
