# THESLIBBI

## Spielverlauf

In Level 1 erhält jede Person eine private Karte aus dem Zahlenbereich 1 bis 100. Pro weiterem Level steigt die Handkartenzahl um eins. Innerhalb eines Levels sind alle Kartenwerte verschieden. Die Gruppengröße bestimmt die Anzahl der Level und die gemeinsamen Startleben.

| Personen | Level | Startleben |
| --- | ---: | ---: |
| 2 | 12 | 2 |
| 3 | 10 | 3 |
| 4 | 8 | 4 |

Jede Person entscheidet selbst, wann sie ihre kleinste Handkarte ausspielt. Der Host prüft den Zug gegen die kleinste noch gehaltene Karte am Tisch. Passt die Zahl, wandert sie auf die gemeinsame Ablage.

Bei einem Fehlwurf verliert das Team ein Leben. Der Host entfernt alle noch gehaltenen niedrigeren Karten aus den anderen Händen und legt sie mit der Fehlkarte offen ab. Die Anzeige „Übersprungene Karten“ führt die entfernten Werte und ihre bisherigen Besitzer auf. Das Team setzt das Spiel mit den höheren Handkarten fort.

Nach der letzten Karte startet das nächste Level automatisch mit neu gemischten Karten. Die verbleibenden Leben gehen in das nächste Level über. Das Team gewinnt nach dem letzten Level. Bei null Leben endet die Partie mit einer Niederlage. Aus dem Ergebnis führt „Zurück zur Lobby“ zu einer neuen Partie ab Level 1.

Während des Spiels pausiert der Raumchat. Wenn eine Verbindung ausfällt, pausieren die Züge bis zur Rückkehr. Jeder akzeptierte Zug erhöht den Spielstand um eine Version. Beim Fehlwurf gehören Lebensabzug, Offenlegen und Entfernen der Karten zum selben Zustandswechsel. Bei gleichzeitig eintreffenden Eingaben gilt die Reihenfolge beim Host. Eine überholte Eingabe wird ohne Lebensabzug verworfen. Ein erneut gesendeter, bereits bestätigter Zug wirkt nur einmal.

## Online-Lobby

Auf der Detailseite und unter „Spielraum“ lässt sich eine THESLIBBI-Lobby für zwei, drei oder vier Personen öffnen. Die Runde tritt über einen privaten Link mit Spitznamen bei. Sitzbelegung, Bereitschaft und Lobbychat werden per PeerJS/WebRTC synchronisiert. Ein Gast kann nach einem Verbindungsabbruch im selben Tab auf seinen Platz zurückkehren, solange der Host-Tab geöffnet bleibt und der Platz reserviert ist.

Der Link allein berechtigt zum Beitritt auf einen freien Sitz. Der Raum und seine Chatnachrichten liegen im Arbeitsspeicher des Hosts. Der Gast-Tab merkt sich Spitznamen und Wiedereinstiegskennung im Sitzungsspeicher. Der Host-Browser verarbeitet alle Karten. Jede Spielansicht enthält nur die eigene Hand, die Kartenanzahl der übrigen Sitze und die öffentliche Ablage.

Alle Personen tragen kryptografischen Zufall zur Austeilung bei. Aus diesen Beiträgen leitet der Host für jedes Level einen eigenen Zufallsstrom zur Mischung ab. Beim Levelwechsel überträgt er die neue Levelnummer und die nächste Hand an jeden Sitz. Nach einem Sieg können die Browser den Spielverlauf nachrechnen. Bei einer Niederlage bleiben die Zufallsbeiträge und das vollständige Zugprotokoll privat, da sich daraus die noch verdeckten Karten rekonstruieren ließen. [Einladungen und Vertrauensmodell](backend-entscheidung.md#einladungen-und-daten)

## Impulse und Levelbelohnungen

Das Team startet mit einem Impuls. Alle Personen müssen zustimmen; wer vorschlägt, stimmt damit zu. Während der Abstimmung pausieren normale Kartenaktionen. Eine Ablehnung oder ein Abbruch kostet nichts. Bei Einstimmigkeit wird ein Impuls verbraucht und jede Person mit Karten legt ihre kleinste Karte offen in die separate Impulsablage. Diese verändert den Zahlenwert der regulären Ablage nicht. Wenn alle Hände leer sind, wird das Level abgeschlossen. Nach den abgeschlossenen Leveln 2, 5 und 8 gibt es je einen Impuls, nach 3, 6 und 9 je ein Leben, begrenzt auf drei Impulse und fünf Leben. Abstimmungen werden wie andere Züge protokolliert und synchronisiert. Gleichzeitige Zustimmungen gelten nur für dieselbe noch laufende Abstimmung.

## Schutzrechtsprüfung für den privaten Einsatz am 25. November 2026

- **Regeln und Gestaltung.** Aufsteigendes Ablegen und private Hände sind funktionale Spielideen. Schutz nach § 2 UrhG setzt eine persönliche geistige Schöpfung voraus. Das LG Köln hat bei einem anderen Spiel erläutert, dass eine konkrete schöpferische Auswahl oder Anordnung von Spielelementen im Einzelfall schutzfähig sein kann. Auch konkrete Illustrationen und Regeltexte können geschützt sein. § 69a UrhG erfasst die Ausdrucksformen eines Computerprogramms und nimmt zugrunde liegende Ideen und Grundsätze aus. Die Lobby und die Kartenansicht verwenden eigens für Stichrunde erstellte Oberflächen, Motive und Texte. [§ 2 UrhG](https://www.gesetze-im-internet.de/urhg/__2.html) · [§ 69a UrhG](https://www.gesetze-im-internet.de/urhg/__69a.html) · [LG Köln, 14 O 441/23](https://nrwe.justiz.nrw.de/lgs/koeln/lg_koeln/j2024/14_O_441_23_Urteil_20240111.html)
- **Einladung im Freundeskreis.** Persönliche Beziehungen sind nach § 15 Abs. 3 UrhG bei der Frage der Öffentlichkeit relevant. Die Weitergabe der Links innerhalb einer persönlich verbundenen Runde spricht für eine private Nutzung. Eine künftig frei abrufbare Pages-Website wäre öffentlich zugänglich, auch wenn ihre Spielräume einen Link erfordern. [§ 15 UrhG](https://www.gesetze-im-internet.de/urhg/__15.html) · [§ 19a UrhG](https://www.gesetze-im-internet.de/urhg/__19a.html)
- **Geschäftlicher Verkehr.** Der beschriebene Eigengebrauch ohne Werbung, Käufe und Vermarktung spricht gegen eine Nutzung im geschäftlichen Verkehr im Sinne von §§ 14 und 15 MarkenG. Der wettbewerbsrechtliche Nachahmungsschutz nach § 4 Nr. 3 UWG knüpft an das Angebot im Wettbewerb an. [§ 14 MarkenG](https://www.gesetze-im-internet.de/markeng/__14.html) · [§ 15 MarkenG](https://www.gesetze-im-internet.de/markeng/__15.html) · [§ 2 UWG](https://www.gesetze-im-internet.de/uwg_2004/__2.html) · [§ 4 UWG](https://www.gesetze-im-internet.de/uwg_2004/__4.html)
- **Name THESLIBBI.** Die Websuche nach der exakten Schreibweise ergab keinen Treffer. Eine vollständige Identitäts- und Ähnlichkeitsrecherche in DPMAregister und den europäischen und internationalen Registern steht aus. Der Name ist ein Arbeitstitel. [DPMA · Marken recherchieren](https://www.dpma.de/recherchieren/schutzrechte-recherchieren/marken-recherchieren)

Für die private Nutzung und eigenständige Gestaltung hat die Recherche kein konkretes entgegenstehendes Schutzrecht ergeben. Auch aus der Ähnlichkeit abstrakter Mechaniken allein ergibt sich hier kein konkretes Verbot.
