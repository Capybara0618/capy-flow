"""Validate both Compose graphs offline. Only ephemeral values are used."""
import json
import os
from pathlib import Path
import subprocess

here = Path(__file__).resolve().parent
for mode in ("preview", "live"):
    env = {**os.environ, "CAPY_DEPLOY": mode, "CAPY_DB_PASSWORD": "test-only",
           "PG_ADMIN_PASSWORD": "test-only", "COMPOSE_PROFILES": mode}
    result = subprocess.run(["docker", "compose", "-f", "stack.yaml", "config", "--format", "json"],
                            cwd=here, env=env, stdout=subprocess.PIPE, check=True)
    project = json.loads(result.stdout)
    services = project["services"]
    assert set(services) == {mode, "db", "web", "api", "backup"}
    assert Path(project["secrets"]["owner"]["file"]).parent.name == mode
    assert Path(project["secrets"]["owner"]["file"]).parent.parent.name == "full"
    assert not any(s.get("ports") for n,s in services.items() if n != mode)
    ports = services[mode]["ports"]
    if mode == "preview":
        assert len(ports) == 1 and ports[0]["host_ip"] == "127.0.0.1" and str(ports[0]["published"]) == "18181"
    else:
        assert {int(p["published"]) for p in ports} == {80,443}
    assert project["name"] == "capy-full-" + mode
    assert services["backup"]["depends_on"]["web"]["condition"] == "service_healthy"
    assert services["api"]["environment"]["CAPY_DEPLOY"] == mode
    assert project["volumes"]["database"]["name"] == project["name"] + "_database"
    print("PASS", mode, "service graph, port boundaries, isolated volume")
