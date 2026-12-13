"""Exercise the packaged F02 backend over HTTP on its default loopback address."""

import http.client
import json
import uuid


def request(method, path, expected, body=None):
    connection = http.client.HTTPConnection("127.0.0.1", 8080, timeout=5)
    try:
        headers = {} if body is None else {"Content-Type": "application/json"}
        connection.request(method, "/api/v1" + path, body=body, headers=headers)
        response = connection.getresponse()
        payload = response.read()
        assert response.status == expected, (method, path, response.status, payload)
        return json.loads(payload)
    finally:
        connection.close()


def action(revision):
    return json.dumps({
        "actionId": str(uuid.uuid4()),
        "attackId": "SWIFT_STRIKE",
        "expectedRevision": revision,
    })


def main():
    assert request("GET", "/health", 200) == {"status": "UP"}
    catalog = request("GET", "/catalog", 200)
    assert {attack["id"] for attack in catalog["attacks"]} >= {"SWIFT_STRIKE"}
    character = request("POST", "/characters", 201, json.dumps({
        "name": "Ari", "species": "ELF", "weapon": "EARTHCLEAVER",
        "armour": "WINDWOVEN", "cosmetic": "EMBER",
    }))
    start = request("POST", "/battles", 201, json.dumps({"characterId": character["id"]}))
    battle_path = "/battles/" + start["battle"]["id"]
    assert start["battle"]["player"]["attributes"] == character["attributes"]
    assert request("GET", battle_path, 200) == start

    first_action = action(0)
    outcome = request("POST", battle_path + "/actions", 200, first_action)
    assert outcome["events"][0]["actor"] == "PLAYER"
    assert request("POST", battle_path + "/actions", 200, first_action) == outcome
    assert request("POST", battle_path + "/actions", 409, action(0))["code"] == "STALE_REVISION"
    assert request("GET", battle_path, 200) == outcome

    while outcome["battle"]["winner"] is None:
        revision = outcome["battle"]["revision"]
        assert revision < 96, "Battle did not finish within 96 exchanges."
        outcome = request("POST", battle_path + "/actions", 200, action(revision))

    final_revision = outcome["battle"]["revision"]
    rejected = request("POST", battle_path + "/actions", 409, action(final_revision))
    assert rejected["code"] == "BATTLE_FINISHED"
    rematch = request("POST", battle_path + "/rematch", 200)["battle"]
    assert rematch["id"] != outcome["battle"]["id"]
    assert rematch["revision"] == 0 and rematch["turn"] == "PLAYER"
    assert rematch["player"]["health"] == rematch["player"]["attributes"]["maxHealth"]
    assert request("GET", battle_path, 200) == outcome

    # An iterable uses chunked encoding, so the server cannot rely on Content-Length.
    oversized = request("POST", "/characters", 413, iter([b" " * 2048, b" " * 2049]))
    assert oversized["code"] == "REQUEST_TOO_LARGE"
    print("PASS: seven endpoints, idempotent retry, stale recovery, knockout, rematch, chunked body limit")


if __name__ == "__main__":
    main()
