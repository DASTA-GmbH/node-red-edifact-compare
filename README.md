# DASTA EDIFACT Compare for Node-RED

Which order lines need attention before a buyer accepts a supplier response?
Give this node a paired ORDERS and ORDRSP message. It compares lines by LIN number,
so two lines for the same article stay distinct. All comparisons run in the current
Node-RED runtime. No network calls, file reads or runtime dependencies are needed by the node.

[English walkthrough](https://www.dasta-gmbh.de/en/insights/edifact-compare/) ·
[Praxisbeispiel auf Deutsch](https://www.dasta-gmbh.de/wissen/edifact-compare/)

## Install and try

Use Node.js 22.22 or later with Node-RED 4 or 5. From a checkout run
`npm test` and `npm pack`. In your Node-RED user directory (often `~/.node-red`)
run `npm install /absolute/path/to/dastagmbh-node-red-edifact-compare-0.1.0.tgz`
and restart Node-RED. If installing from the public registry, the package name is
`@dastagmbh/node-red-edifact-compare`.

Import [examples/compare.json](https://github.com/DASTA-GmbH/node-red-edifact-compare/blob/main/examples/compare.json)
in the editor. Deploy the flow and click each Inject button with the Debug sidebar open.
All example data is synthetic. The examples require no external services.

1. One line matches. Output 1 reports `unchangedCount: 1`.
2. Output 2 reports four lines for review. LIN 10 changes quantity and date,
   LIN 30 is absent, LIN 40 changes unit and LIN 50 is new. LIN 20 still matches.
3. Output 3 reports `mismatch` because the reply references a different order.

### Which 24 pieces still need confirmation?

Open the second Inject node and find both `A-100` lines in `orders`. LIN 10 requests 12 pieces
and LIN 30 requests 24. Click Inject and look for `{"number":"30","issues":["missing"]}`
on output 2. The reply’s nine pieces belong to LIN 10. Keep LIN 30 open and ask the supplier
to confirm its quantity and date before the invoice arrives.

Compare this with [DASTA’s separate n8n invoice check](https://www.dasta-gmbh.de/en/insights/n8n-invoice-matching/).
It matches an invoice, an order and a receipt by order ID and SKU. The two `A-100` lines share
that key. Resolve the line references first. The review payload cannot serve as a goods receipt.

## Message contract

Pass one object as `msg.payload` with two text properties, `orders` and `ordrsp`.
Pair the messages upstream. The node keeps no order history. It replaces the payload
and passes other message properties through, including any data you put there.
Only enable Debug for synthetic data.

| Output | payload.status | Use |
| --- | --- | --- |
| 1 | unchanged | No discrepancy in the fields checked. Confirm trading partners and terms separately. |
| 2 | review | Inspect changed lines or a conflicting BGM function. |
| 3 | error | Check input, profile, reference or partners. Never treat as a match. |

Outputs 1 and 2 provide `changed` (an array of line numbers and issue codes),
`unchangedCount` and `headerConflict`. For example, an ORDRSP with BGM function 4
and no visible change still goes to output 2. Issue codes are `item`, `unit`,
`amount`, `date`, `status`, `extraLine` and `missing`.

```json
{"status":"review","headerConflict":false,"changed":[{"number":"10","issues":["amount","date"]},{"number":"30","issues":["missing"]},{"number":"40","issues":["unit"]},{"number":"50","issues":["extraLine"]}],"unchangedCount":1}
```

Errors contain a short `code` and may include `messageType` and `segment`
(counting from 1, excluding UNA). Check both the reported and previous segments.
Examples include `input` for missing strings, `mismatch` for a different order
reference and `party` for inconsistent partner identifiers. Raw EDIFACT text
and article values are omitted from the result.

## Grenzen des Vergleichs / Scope

Je ein ORDERS- und ORDRSP-Text im unterstützten D.96A-Profil. Der zweite
Beispielablauf zeigt vier auffällige Positionen. Obwohl Artikel A-100 zweimal
bestellt wurde, fehlt die Antwort zu LIN 30. Die Positionsnummer entscheidet.
Ausgang 1 zeigt gleiche Vergleichsfelder, Ausgang 2 führt zur manuellen Prüfung,
Ausgang 3 meldet Eingabe- oder Zuordnungsfehler. Keine automatische Auftragsfreigabe.

Öffnen Sie im zweiten Inject-Knoten `orders`. Für `A-100` stehen 12 Stück in LIN 10 und
24 in LIN 30. Lösen Sie den Test aus und suchen Sie an Ausgang 2 nach `missing` für LIN 30.
Die neun Stück der Antwort gehören zu LIN 10. Lassen Sie LIN 30 offen und klären Sie Menge
und Liefertermin vor Rechnungseingang mit dem Lieferanten.

Im [separaten n8n-Rechnungsabgleich von DASTA](https://www.dasta-gmbh.de/wissen/n8n-rechnungsabgleich/)
verbinden Bestellnummer und Artikelnummer die Rechnung mit Bestellung und Wareneingang.
Beide Positionen für `A-100` hätten denselben Schlüssel. Klären Sie zuerst die Zuordnung
der Positionen. Der Prüfhinweis belegt keinen Wareneingang.

One message per string, printable ASCII, optional BOM and UNA, 1 MiB,
20,000 segments and 5,000 lines maximum per message. Limited D.96A profile:
BGM 220/9 and 231/4 or 231/29, order reference RFF+ON, line identifiers,
quantity, unit and delivery date. Dates use format 102. No price comparison,
unit conversion, automatic approval or full EDIFACT validation. Valid messages
outside this profile may be rejected. See the [full profile and upstream core](https://github.com/DASTA-GmbH/edifact-compare-vscode/tree/v0.1.1).
The parser and comparator come from DASTA EDIFACT Compare 0.1.1 (Apache-2.0).
