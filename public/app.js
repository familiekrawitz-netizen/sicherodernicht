const CONSENT_KEY = 'sicherodernicht-consent-v1';
const AUDIENCE_KEY = 'sicherodernicht-audience';
const AUDIENCE_NUDGE_DISMISSED_KEY = 'sicherodernicht-audience-nudge-dismissed';
const AUDIENCE_CHOSEN_KEY = 'sicherodernicht-audience-chosen';
const IS_PUBLIC_APP = document.body.dataset.appMode === 'public';
const API_PREFIX = IS_PUBLIC_APP ? '/api/public' : '/api';

function appEndpoint(path) {
  return `${API_PREFIX}${path}`;
}

function storedConsent() {
  try {
    return JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null');
  } catch (error) {
    return null;
  }
}

function hasComfortConsent() {
  const consent = storedConsent();
  return consent && consent.comfort === true;
}

function cleanupComfortStorage() {
  localStorage.removeItem('sicherodernicht-language');
  localStorage.removeItem('sicherodernicht-share-company-location');
  localStorage.removeItem('sicherodernicht-login-code');
  localStorage.removeItem('sicherodernicht-login-pin');
  localStorage.removeItem('sicherodernicht-design-mode');
  localStorage.removeItem(AUDIENCE_KEY);
  localStorage.removeItem(AUDIENCE_NUDGE_DISMISSED_KEY);
  localStorage.removeItem(AUDIENCE_CHOSEN_KEY);
}

function rememberComfortValue(key, value) {
  if (hasComfortConsent()) {
    localStorage.setItem(key, value);
  }
}

const state = {
  language: hasComfortConsent() ? localStorage.getItem('sicherodernicht-language') || 'de' : 'de',
  userPos: null,
  token: sessionStorage.getItem('sicherodernicht-token') || '',
  user: null,
  currentView: 'week',
  locationSource: '',
  locationLabel: '',
  demoMode: false,
  savingRating: false,
  mapRequestId: 0,
  mapUnavailable: false,
  emergencyMode: false,
  funMode: false,
  mapData: null,
  areaData: null,
  companyMembers: [],
  companyAlerts: [],
  searchResults: [],
  searchRequestId: 0,
  cellCircles: [],
  stampedCellId: '',
  privatePendingRatings: [],
  followUser: false,
  pendingFunPos: null,
  tickerItems: [],
  legendFilter: null,
  guidanceTarget: '',
  currentAlertIndex: -1,
  companyDangerView: false,
  ratingLocks: {},
  shareCompanyLocation: hasComfortConsent() ? localStorage.getItem('sicherodernicht-share-company-location') !== 'off' : true,
  loginMode: 'login'
};

const texts = {
  de: {
    defaultView: 'Standard: dieses Jahr',
    brandClaim: 'Sicher unterwegs. Schöne Orte teilen.',
    heroTitle: 'Wie funktioniert es?',
    ratingQuestion: 'Wie fühlt es sich hier an?',
    funQuestion: 'Was war hier besonders?',
    communityMapTitle: 'Bewertungen im Zeitraum',
    trustRegion: 'Region · ca. 175 m',
    trustThreshold: 'Öffentlich ab 3',
    trustSubjective: 'Subjektiver Eindruck',
    ratingPrivacyDetail: 'Öffentlich erscheinen nur zusammengefasste Regionen mit mindestens drei unabhängigen Bewertungen. Dein grauer Stempel ist vorher nur für dich sichtbar. Die Werte sind subjektiv und keine Sicherheitsgarantie.',
    journeySummary: 'Ort wählen → Eindruck bewerten → anonym beitragen',
    heroCopy: 'Teile mit anderen, wie Du dich an einem bestimmten Ort gefühlt hast und wo Du viel Spaß hattest. Die Karte zeigt Dir, wie andere Menschen die Umgebung bewerten, ohne bestimmte Geschäfte oder Personen herauszustellen.',
    locateMe: 'Mein Standort',
    locateActionHint: 'freigeben · zentrieren · anzeigen',
    locationActionPending: 'Browser-Freigabe abwarten',
    locationDisclosureCompact: 'Standort mit Freigabe · Datenschutz',
    details: 'Details',
    locationDisclosureDefault: 'Bei bestehender Browserfreigabe wird dein Standort beim Öffnen einmal abgefragt. Sonst tippe auf „Mein Standort“. Widerruf in den Browsereinstellungen. Beim Start wird die Umgebung lokal ausgewertet. OpenStreetMap lädt Karten für den Ausschnitt. Manuelle Ortswahl, Hilfsortsuche und Bewertungen können Ortsdaten an den Server oder Kartendienste senden.',
    demoNotice: 'Beispieldaten · keine echten Lagehinweise',
    mapEmptyTitle: 'Noch keine bestätigten Bewertungen in dieser Ansicht',
    mapEmptyCopy: 'Noch keine bestätigten Bewertungen in dieser Ansicht. Wähle einen Ort und trage anonym bei.',
    dockMap: 'Karte', dockSearch:'Suche',
    originStreet:'Adresse', originMap:'Karte', incidentDetails:'Sichtbarkeit & Datenschutz',
    dockRate: 'Bewerten',
    dockReports: 'Verlauf',
    ratingLocationLabel: 'Du bewertest',
    ratingLocationUnset: 'Tippen nutzt deinen Standort',
    response: 'Polizei-/Feuerwehreinsatz',
    ratingLocationGps: 'Deinen aktuellen Standort',
    ratingLocationMap: 'Den auf der Karte gewählten Ort',
    ratingLocationSearch: 'Das gewählte Suchergebnis',
    chooseOnMap: 'Auf Karte wählen',
    mapInstruction: 'Tippe auf die Karte, um einen Ort zu wählen.',
    rateHere: 'Hier bewerten',
    incidentWhere:'Wo ist es passiert?', incidentGps:'Meinen Standort verwenden', incidentLocate:'Standort bestimmen',
    incidentStreet:'Straße suchen', incidentMap:'Ausgewählten Kartenort übernehmen',
    incidentProvider:'Suche über die App und OpenStreetMap. Bitte Hausnummer und Ort ergänzen.',
    incidentOpen:'Ereignis melden', incidentChoose:'Was ist passiert?', accident:'Unfall', fire:'Brand',
    obstruction:'Blockierter Weg', otherIncident:'Sonstiges Ereignis', incidentCancel:'Abbrechen',
    incidentSend:'Hinweis senden', incidentConfirm:'Ich habe das gerade selbst dort beobachtet.',
    incidentHelp:'Kein Notruf. Bei akuter Gefahr in Deutschland 112 oder 110 anrufen.',
    outage:'Stromausfall', majorIncident:'Schwere Gefahrenlage',
    weather:'Unwetter',
    incidentPrivacy:'Bei schwerer Gefahrenlage sofort öffentlich als ungeprüfter Hinweis (ungefährer Bereich, Uhrzeit, bis zu 1 Stunde). Sonst erst nach Prüfung. Gerasterte Hinweise bis 24 Stunden. Warnungen gelten 2 Stunden, bei Brand 4, schwerer Gefahrenlage 6 und Stromausfall 12 Stunden ab dem letzten bestätigten Hinweis. Danach grober Verlauf bis zu 180 Tage.',
    historyTitle:'Ereignisverlauf',
    historyHint:'Geprüfte frühere Meldungen im Kartenausschnitt. Violette Flächen zeigen ungefähre Bereiche, keine akuten Warnungen. Ohne neue Beiträge werden Farben nach 7 Tagen blasser.',
    ratingNeedsPlace: 'Wähle zuerst einen Ort – über Standort, Suche oder Karte.',
    ratingReady: 'Ort gewählt – jetzt kannst du deinen Eindruck bewerten.',
    locationDisclosureCompany: 'Firmenmodus: Wenn „Meinen Standort teilen“ aktiv ist, wird dein gerundeter Standort an den Server gesendet und Teammitgliedern deiner Firma angezeigt. Du kannst das Teilen jederzeit ausschalten. Karten, Ortssuche und nahegelegene Hilfsorte nutzen OpenStreetMap-Dienste.',
    offlineNotice: 'Offline: Karten, aktuelle Bewertungen und Warnmeldungen können eingeschränkt sein.',
    connectionUnavailable: 'Aktuelle Daten sind nicht erreichbar. Angezeigte Daten können veraltet sein.',
    retryConnection: 'Erneut laden',
    requestTimeout: 'Die Antwort dauert zu lange. Bei einer gesendeten Bewertung ist der Speicherstatus unklar. Bitte lade die Ansicht erneut, bevor du noch einmal bewertest.',
    ratingSending: 'Deine Bewertung wird gespeichert …',
    ratingPublished: 'Bewertung veröffentlicht',
    ratingSavedPrivate: 'Bewertung gespeichert · öffentlich ab 3 unabhängigen Bewertungen',
    findHelpPlaces: 'Hilfsorte über OpenStreetMap suchen',
    helpPlacesPrivacy: 'Übermittelt den gewählten Ort gerundet an Overpass. Keine Notruf- oder Verfügbarkeitsauskunft.',
    areaUnavailable: 'Informationen zu diesem Ort sind gerade nicht erreichbar.',
    installApp: 'Als App installieren',
    installIosHint: 'In Safari: Teilen antippen und dann „Zum Home-Bildschirm“ wählen.',
    todayMode: 'Heute',
    thisWeek: 'Diese Woche',
    thisMonth: 'Dieser Monat',
    thisYear: 'Dieses Jahr',
    search: 'Suchen',
    yourPosition: 'Dein Standort',
    noPosition: 'Noch nicht gesetzt',
    locating: 'Standort wird ermittelt...',
    locationRequestPending: 'Standortanfrage läuft. Bitte bestätige gegebenenfalls die Browser-Abfrage.',
    locationFound: 'Standort gefunden und auf der Karte zentriert.',
    currentMode: 'Ansicht',
    quickRate: 'Schnell bewerten',
    radiusHint: 'Automatisch auf 100 m gerundet',
    funMode: 'Spaß gehabt?',
    funModeHint: 'Fun-Bewertungen öffnen',
    funModeHintOpen: 'Fun-Bewertungen schließen',
    ratingInvite: 'Wie ist es hier? Teile es mit Anderen:',
    emergency: 'Notfall',
    emergencyInfo: 'Nur für registrierte Firmennutzer',
    emergencyCall: 'Bei akuter Gefahr 110 anrufen',
    needSecurity: 'Ich brauche mehr Sicherheit! Für Informationen zu unseren Partnern und Hilfsangeboten hier klicken!',
    needSecurityLead: 'Ich brauche mehr Sicherheit!',
    needSecurityMore: 'Partner und Hilfsangebote öffnen',
    orientation: 'Aktuelle Meldungen',
    currentReports: 'Aktuelle Meldungen',
    currentAlertSingular: 'aktuelle Meldung',
    currentAlertPlural: 'aktuelle Meldungen',
    noCurrentAlerts: 'Keine aktuellen Meldungen',
    guidanceSearch: 'Schnellziele',
    guidanceSearchHint: 'Favorit · Polizei · Krankenhaus',
    guidanceBeautiful: 'Schöner Ort',
    policeEmergency: 'Polizei · Telefon 110',
    hospitalEmergency: 'Krankenhaus · Telefon 112',
    guidanceSelectHint: 'Wähle ein Ziel für den Richtungspfeil.',
    guidanceNoTarget: 'Kein passendes Ziel gefunden.',
    guidanceFromLocation: 'Richtung ab deinem Standort',
    reportSingular: 'Meldung',
    reportPlural: 'Meldungen',
    last24Hours: 'letzte 24 Stunden',
    showOnMap: 'Anzeigen',
    filterActive: 'Filter aktiv',
    filterEnded: 'Filter wieder ausgeblendet',
    filterNoResults: 'Keine passenden Meldungen in dieser Kategorie gefunden.',
    filterNearestShown: 'Nächster passender Bereich ist sichtbar.',
    alertsTitle: 'Registrierte Nutzer',
    logout: 'Logout',
    adTitle: 'biss-berlin.com',
    bannerCopy: 'Präsentiert von der Berliner Initiative sichere Stadt e.V.',
    excellentNearby: 'Pfeile zeigen zum nachsten sehr gut bewerteten Ort',
    centerMap: 'Zentrieren',
    searchPlaceholder: 'Wohin? Straße, Nr., Ort',
    viewYear: 'Dieses Jahr',
    viewMonth: 'Dieser Monat',
    viewWeek: 'Diese Woche',
    viewToday: 'Heute',
    locateError: 'Standort konnte nicht bestimmt werden.',
    locationDeniedHint: 'iPhone liefert keinen Standort. Bitte Standort in iOS erlauben oder Karte auf den Ort schieben.',
    locationPermissionDenied: 'Grund: Die Standortfreigabe wurde verweigert. iPhone: Einstellungen > Datenschutz & Sicherheit > Ortungsdienste > Safari-Websites/Chrome erlauben. Android: Browser-Einstellungen > Website-Einstellungen > Standort erlauben. Danach die Seite neu laden und erneut "Mein Standort" drücken. Du kannst auch die Karte auf den Ort schieben; dann nutzen wir die Kartenmitte.',
    locationUnavailable: 'Standort ist gerade nicht verfügbar. Bitte WLAN/Mobilfunk aktivieren oder Karte auf den Ort schieben.',
    locationTimeout: 'Standortabfrage dauerte zu lange. Bitte erneut versuchen oder Karte auf den Ort schieben.',
    locationFrameHint: 'Die App scheint eingebettet zu sein. Der Rahmen muss allow="geolocation" erlauben.',
    mapCenterFallback: 'Standort nicht verfügbar. Tippe den gewünschten Bereich ausdrücklich auf der Karte an.',
    secureContext: 'Geolocation braucht HTTPS oder localhost.',
    searching: 'Suche läuft …',
    noSearchResults: 'Ort nicht gefunden. Bitte suche genauer oder mit Stadtangabe.',
    selectLocationFirst: 'Bitte zuerst deinen Standort setzen.',
    ratingSaved: 'Bewertung gespeichert.',
    ratingBlocked: 'Bitte warte etwas, bevor du denselben Bereich erneut bewertest.',
    ratingLimitReached: 'Dein Bewertungslimit ist vorerst erreicht. Bitte versuche es später erneut.',
    ratingUnderReview: 'Bewertung gespeichert · auffälliges Muster wird automatisch geprüft',
    funSaved: 'Fun-Hinweis gespeichert.',
    emergencyOn: 'Notfallpfeile zu Polizei und Krankenhaus sind eingeblendet.',
    emergencyOff: 'Notfallansicht wieder ausgeblendet.',
    loadingArea: 'Bereich wird geladen...',
    noAreaData: 'Noch keine Daten im 100-Meter-Radius.',
    yearSummary: 'Durchschnitt letztes Jahr',
    todaySummary: 'Durchschnitt letzte 7 Tage',
    noData: 'Keine Daten',
    nearestExcellent: 'Nächstes Top-Gebiet',
    nearestPolice: 'Nächste Polizeiwache',
    nearestHospital: 'Nächstes Krankenhaus',
    loginIntro: 'Login fur Privat- und Firmennutzer. Privatkonten konnen hier auch direkt neu angelegt werden.',
    privateAccess: 'Privatzugang',
    companyAccess: 'Firmenzugang',
    privateDemo: 'Privatzugang: direkt registrieren oder vorhandene Zugangsdaten nutzen.',
    companyDemo: 'Firmenzugang: Daten werden vom Admin vergeben.',
    loginCode: 'Login-Code',
    loginPin: 'PIN',
    loginSubmit: 'Einloggen',
    rememberLogin: 'Login-Code auf diesem Gerät merken',
    loginTab: 'Login',
    registerTab: 'Privat registrieren',
    registerIntro: 'Privatkonto in wenigen Schritten anlegen. Firmenzugänge werden weiterhin vom Admin vergeben.',
    registerName: 'Name',
    registerCode: 'Eigener Login-Code',
    registerCodeHint: '3 bis 24 Zeichen: Buchstaben, Zahlen, _ oder -',
    registerPin: 'Eigene PIN',
    registerPinHint: 'Format: 5 Ziffern und 2 Buchstaben, z. B. 12345ab',
    registerEmail: 'E-Mail (optional)',
    registerEmailHint: 'Nur nötig, wenn du Neuigkeiten per E-Mail möchtest.',
    registerNewsletter: 'Ich möchte per E-Mail über Neuigkeiten informiert werden.',
    registerNewsletterDoi: 'Neuigkeiten per E-Mail werden erst nach Bestätigung über einen separaten Link aktiviert.',
    registerSubmit: 'Privatkonto anlegen',
    registerSuccess: 'Privatkonto angelegt. Du bist jetzt eingeloggt.',
    registerSuccessPendingNewsletter: 'Privatkonto angelegt. Die E-Mail-Einwilligung ist vorbereitet und wird nach Bestätigung des Links aktiv.',
    registerSuccessMailSetupPending: 'Der Bestätigungsversand ist vorbereitet. Der Maildienst wird noch angeschlossen.',
    loggedInAs: 'Angemeldet als',
    alertButton: 'Alarmmeldung 6 senden',
    dangerButton: 'aktuelle Gefahr',
    dangerOnly: 'Nur für registrierte Nutzer',
    dangerCallout: 'Bei Gefahr immer zuerst <strong>Polizei Tel.: 110</strong> oder <strong>Feuerwehr Tel.: 112</strong> anrufen!',
    dangerRegistrationHint: 'Registrierung erforderlich',
    emergencyRegistrationHint: 'Firmennutzer-Registrierung erforderlich',
    companyOnlyEmergency: 'Notfall ist nur für registrierte Firmennutzer aktiv.',
    companyAlertSelectHint: 'Bitte Art der Notfallmeldung auswählen.',
    companyModeTitle: 'Einsatzmodus',
    companyModeSubtitle: 'Professionelle Oberfläche: Gefahren melden, Teamlage prüfen, aktuelle Meldungen auf der Karte ansteuern.',
    companyQuickActions: 'Sofortmeldung',
    companyGeneralDanger: 'Aktuelle Gefahr melden',
    companyCategories: 'Gefahrenart auswählen',
    companyEmergencyNotice: 'Immer zuerst Polizei Tel.: 110, oder Feuerwehr Tel.: 112 informieren.',
    companyPublicRatings: 'Lagebewertung 5 bis 1',
    alertHint: 'Diese Meldungen sind nachvollziehbar und für andere sichtbar. Textmeldung wird nach Druck auf Meldungs-Knopf mitgesendet.',
    alertPlaceholder: 'Kurzbeschreibung, z. B. Unfall oder Gefahr',
    companyTools: 'Gefahrenmeldung',
    companyOverview: 'Einsatzübersicht',
    activeAlerts24: 'Gefahren letzte 24h',
    visibleTeam: 'sichtbare Teamstandorte',
    ownLocationStatus: 'Eigener Standort',
    showNextAlert: 'Aktuelle Gefahren zeigen',
    companyDangerRadiusShown: 'Gefahren im 50-km-Umkreis angezeigt',
    companyDangerOutsideHint: 'Nächste Gefahr außerhalb des 50-km-Umkreises',
    exportData: 'Export CSV',
    responseChain: 'Rettungskette',
    responseChainText: 'Lage prüfen, Team warnen, bei akuter Gefahr 110 anrufen. Meldung kurz, sachlich und ohne unnötige Personendaten erfassen.',
    recentCompanyAlerts: 'Letzte Firmenmeldungen',
    noCompanyAlerts: 'Keine wichtigen Firmenmeldungen der letzten 24 Stunden',
    privateTools: 'Privatkonto',
    memberLocations: 'Aktuelle Team-Standorte',
    shareMyLocation: 'Meinen Standort teilen',
    focusMember: 'Anzeigen',
    lastSeen: 'zuletzt',
    sharingOn: 'Standort wird geteilt',
    sharingOff: 'Standort wird nicht geteilt',
    companyNoMembers: 'Teamstandorte anzeigen',
    alertSent: 'Alarmmeldung wurde ausgelost.',
    alertPoll: 'Neue Alarmmeldung',
    loginFailed: 'Login fehlgeschlagen.',
    loginWrongData: 'Login-Code oder PIN ist falsch.',
    loginRemainingAttempts: 'Noch {count} Versuche, dann 15 Minuten gesperrt.',
    loginRemainingAttemptSingle: 'Noch 1 Versuch, dann 15 Minuten gesperrt.',
    loginLocked: 'Zu viele falsche Eingaben. Bitte 15 Minuten warten.',
    loginAdminNotified: 'Der Admin wurde automatisch informiert.',
    police: 'Polizei',
    hospital: 'Krankenhaus',
    mapPopupReports: 'Meldungen',
    mapPopupAverage: 'Durchschnitt',
    funLabels: {
      first_kiss: 'Erster Kuss',
      sport_success: 'Größter sportlicher Erfolg',
      best_recovery: 'Beste Erholung',
      kind_people: 'Nette Menschen',
      interesting_area: 'Interessante Umgebung'
    },
    funSetHint: 'Fun-Ort gesetzt. Jetzt ein Fun-Symbol wählen.',
    alertTypes: {
      general: 'Allgemeiner Alarm',
      gun: 'Schusswaffe',
      knife: 'Messer',
      violence: 'Gewalt',
      mob: 'Mob'
    },
    tickerScores: {
      1: 'Sehr schön',
      2: 'Schön',
      3: 'Neutral',
      4: 'Nicht schön',
      5: 'Schlecht',
      6: 'Aktuelle Gefahr'
    },
    scores: {
      1: 'Sehr gut',
      2: 'Gut',
      3: 'Neutral',
      4: 'Schlecht',
      5: 'Sehr schlecht'
    }
  },
  en: {
    defaultView: 'Default: this year',
    brandClaim: 'Move safely. Share good places.',
    heroTitle: 'How does it work?',
    ratingQuestion: 'How does this place feel?',
    funQuestion: 'What made this place special?',
    communityMapTitle: 'Ratings by period',
    trustRegion: 'Area · approx. 175 m',
    trustThreshold: 'Public after 3',
    trustSubjective: 'Subjective impression',
    ratingPrivacyDetail: 'Only aggregated areas with at least three independent ratings appear publicly. Until then, your grey stamp is visible only to you. Ratings are subjective, not a safety guarantee.',
    journeySummary: 'Choose a place → rate your impression → contribute anonymously',
    heroCopy: 'Share in seconds how a place feels right now. The map shows beautiful, neutral and unsafe areas without exposing individual shops or private people.',
    locateMe: 'My location',
    locateActionHint: 'allow · center · show',
    locationActionPending: 'waiting for browser permission',
    locationDisclosureCompact: 'Location with permission · Privacy',
    details: 'Details',
    locationDisclosureDefault: 'With existing browser permission, your position is checked once at launch. Otherwise tap My location. Revoke permission in browser settings. Nearby ratings are processed locally at launch. OpenStreetMap loads the visible map. Manual location selection, help searches and ratings may send location data to the server or map services.',
    demoNotice: 'Sample data · not real safety information',
    mapEmptyTitle: 'No confirmed ratings in this view yet',
    mapEmptyCopy: 'No confirmed ratings in this view yet. Choose a place and contribute anonymously.',
    dockMap: 'Map',
    dockRate: 'Rate',
    dockReports: 'History',
    ratingLocationLabel: 'You are rating',
    ratingLocationUnset: 'Tap to use your location',
    response: 'Police / fire response',
    ratingLocationGps: 'Your current location',
    ratingLocationMap: 'The place selected on the map',
    ratingLocationSearch: 'The selected search result',
    chooseOnMap: 'Pick on map',
    mapInstruction: 'Tap the map to choose a place.',
    rateHere: 'Rate here',
    dockSearch:'Search', originStreet:'Address', originMap:'Map point', incidentDetails:'Visibility & privacy',
    incidentWhere:'Where did it happen?', incidentGps:'Use my location', incidentLocate:'Find my location',
    incidentStreet:'Search by street', incidentMap:'Use selected map location',
    incidentProvider:'Search via the app and OpenStreetMap. Include the house number and town.',
    incidentOpen:'Report incident', incidentChoose:'What happened?', accident:'Accident', fire:'Fire',
    obstruction:'Blocked path', otherIncident:'Other incident', incidentCancel:'Cancel',
    incidentSend:'Submit report', incidentConfirm:'I just witnessed this incident at the marked place.',
    incidentHelp:'Not an emergency service. In immediate danger in Germany call 112 or 110.',
    outage:'Power outage', majorIncident:'Major emergency',
    weather:'Severe weather',
    incidentPrivacy:'Major emergencies may appear immediately as unverified (approximate area and time, up to 1 hour). Others require review. Rounded reports kept up to 24 hours. Alerts last 2 hours, fires 4, major emergencies 6 and outages 12 hours from the latest confirmed report. Coarse history up to 180 days.',
    historyTitle:'Incident history',
    historyHint:'Reviewed past reports in the visible area. Purple areas indicate approximate locations, not active alerts. Colours fade after 7 days without new reports.',
    ratingNeedsPlace: 'Choose a place first – by location, search or map.',
    ratingReady: 'Place selected – you can now rate your impression.',
    locationDisclosureCompany: 'Company mode: If “Share my location” is active, your rounded location is sent to the server and shown to team members in your company. You can turn sharing off at any time. Maps, place search and nearby help locations use OpenStreetMap services.',
    offlineNotice: 'Offline: Maps, current ratings and alerts may be limited.',
    connectionUnavailable: 'Current data is unavailable. Displayed data may be out of date.',
    retryConnection: 'Reload data',
    requestTimeout: 'The response took too long. If you sent a rating, its save status is unknown. Reload the view before rating again.',
    ratingSending: 'Saving your rating …',
    ratingPublished: 'Rating published',
    ratingSavedPrivate: 'Rating saved · public after 3 independent ratings',
    findHelpPlaces: 'Find help locations via OpenStreetMap',
    helpPlacesPrivacy: 'Sends the rounded selected location to Overpass. Not an emergency call or availability check.',
    areaUnavailable: 'Information about this place is temporarily unavailable.',
    installApp: 'Install app',
    installIosHint: 'In Safari, tap Share and then “Add to Home Screen”.',
    todayMode: 'Today',
    thisWeek: 'This week',
    thisMonth: 'This month',
    thisYear: 'This year',
    search: 'Search',
    yourPosition: 'Your location',
    noPosition: 'Not set yet',
    locating: 'Locating...',
    locationRequestPending: 'Location request in progress. Please confirm the browser prompt if it appears.',
    locationFound: 'Location found and centered on the map.',
    currentMode: 'View',
    quickRate: 'Quick rate',
    radiusHint: 'Automatically rounded to 100 m',
    funMode: 'Had fun?',
    funModeHint: 'Open fun ratings',
    funModeHintOpen: 'Close fun ratings',
    ratingInvite: 'How is it here? Share it with others:',
    emergency: 'Emergency',
    emergencyInfo: 'Company accounts only',
    emergencyCall: 'In immediate danger: 110',
    needSecurity: 'I need more safety! Click here for information about our partners and support offers!',
    needSecurityLead: 'I need more safety!',
    needSecurityMore: 'Open partners and support offers',
    orientation: 'Current reports',
    currentReports: 'Current reports',
    currentAlertSingular: 'current report',
    currentAlertPlural: 'current reports',
    noCurrentAlerts: 'No current reports',
    guidanceSearch: 'Quick destinations',
    guidanceSearchHint: 'Favorite · police · hospital',
    guidanceBeautiful: 'Beautiful place',
    policeEmergency: 'Police · Phone 110',
    hospitalEmergency: 'Hospital · Phone 112',
    guidanceSelectHint: 'Choose a destination for the direction arrow.',
    guidanceNoTarget: 'No matching destination found.',
    guidanceFromLocation: 'Direction from your location',
    reportSingular: 'report',
    reportPlural: 'reports',
    last24Hours: 'last 24 hours',
    showOnMap: 'Show',
    filterActive: 'Filter active',
    filterEnded: 'Filter hidden again',
    filterNoResults: 'No matching reports found in this category.',
    filterNearestShown: 'Nearest matching area is visible.',
    alertsTitle: 'Registered users',
    logout: 'Logout',
    adTitle: 'biss-berlin.com',
    bannerCopy: 'Presented by Berliner Initiative sichere Stadt e.V.',
    excellentNearby: 'Arrows point to the next very well rated area',
    centerMap: 'Center',
    searchPlaceholder: 'Where to? Street, city',
    viewYear: 'This year',
    viewMonth: 'This month',
    viewWeek: 'This week',
    viewToday: 'Today',
    locateError: 'Could not determine location.',
    locationDeniedHint: 'iPhone did not provide a location. Please allow location access or move the map to the place.',
    locationPermissionDenied: 'Reason: Location access was denied. iPhone: Settings > Privacy & Security > Location Services > allow Safari Websites/Chrome. Android: browser settings > site settings > allow location. Then reload the page and tap "My location" again. You can also move the map to the place; then we use the map center.',
    locationUnavailable: 'Location is currently unavailable. Please enable Wi-Fi/mobile data or move the map to the place.',
    locationTimeout: 'Location request timed out. Please try again or move the map to the place.',
    locationFrameHint: 'The app seems to be embedded. The frame must allow geolocation.',
    mapCenterFallback: 'Location unavailable. Please tap the intended area explicitly on the map.',
    secureContext: 'Geolocation requires HTTPS or localhost.',
    searching: 'Searching...',
    noSearchResults: 'Place not found. Please try a more specific search.',
    selectLocationFirst: 'Please set your location first.',
    ratingSaved: 'Rating saved.',
    ratingBlocked: 'Please wait a bit before rating the same area again.',
    ratingLimitReached: 'Your rating limit has been reached for now. Please try again later.',
    ratingUnderReview: 'Rating saved · unusual pattern is being checked automatically',
    funSaved: 'Fun marker saved.',
    emergencyOn: 'Emergency arrows to police and hospital are visible.',
    emergencyOff: 'Emergency overlay hidden again.',
    loadingArea: 'Loading nearby area...',
    noAreaData: 'No data inside the 100 meter radius yet.',
    yearSummary: 'Average last year',
    todaySummary: 'Average last 7 days',
    noData: 'No data',
    nearestExcellent: 'Next top-rated area',
    nearestPolice: 'Nearest police station',
    nearestHospital: 'Nearest hospital',
    loginIntro: 'Login for private and company users. Private accounts can also be created here directly.',
    privateAccess: 'Private access',
    companyAccess: 'Company access',
    privateDemo: 'Private access: register directly or use existing credentials.',
    companyDemo: 'Company access: credentials are assigned by the admin.',
    loginCode: 'Login code',
    loginPin: 'PIN',
    loginSubmit: 'Log in',
    rememberLogin: 'Remember login code on this device',
    loginTab: 'Log in',
    registerTab: 'Private sign-up',
    registerIntro: 'Create a private account in a few steps. Company access is still assigned by the admin.',
    registerName: 'Name',
    registerCode: 'Your login code',
    registerCodeHint: '3 to 24 chars: letters, numbers, _ or -',
    registerPin: 'Your PIN',
    registerPinHint: 'Format: 5 digits and 2 letters, e.g. 12345ab',
    registerEmail: 'Email (optional)',
    registerEmailHint: 'Only needed if you want updates by email.',
    registerNewsletter: 'I want to receive updates by email.',
    registerNewsletterDoi: 'Email updates only become active after you confirm a separate link.',
    registerSubmit: 'Create private account',
    registerSuccess: 'Private account created. You are now logged in.',
    registerSuccessPendingNewsletter: 'Private account created. Email consent is prepared and will become active after link confirmation.',
    registerSuccessMailSetupPending: 'Confirmation delivery is prepared. The mail service still needs to be connected.',
    loggedInAs: 'Logged in as',
    alertButton: 'Send alert 6',
    dangerButton: 'current danger',
    dangerOnly: 'Registered users only',
    dangerCallout: 'In danger, always call <strong>police: 110</strong> or <strong>fire brigade: 112</strong> first!',
    dangerRegistrationHint: 'Registration required',
    emergencyRegistrationHint: 'Company registration required',
    companyOnlyEmergency: 'Emergency is only active for registered company users.',
    companyAlertSelectHint: 'Please choose the type of emergency report.',
    companyModeTitle: 'Operations mode',
    companyModeSubtitle: 'Professional interface: report danger, check team status and jump to current alerts on the map.',
    companyQuickActions: 'Immediate report',
    companyGeneralDanger: 'Report current danger',
    companyCategories: 'Choose danger type',
    companyEmergencyNotice: 'Always inform police Tel.: 110 or fire brigade Tel.: 112 first.',
    companyPublicRatings: 'Area rating 5 to 1',
    alertHint: 'These reports are attributable and visible to others. The text note is sent after pressing a report button.',
    alertPlaceholder: 'Short note, e.g. accident or threat',
    companyTools: 'Danger report',
    companyOverview: 'Operations overview',
    activeAlerts24: 'Dangers last 24h',
    visibleTeam: 'visible team locations',
    ownLocationStatus: 'Own location',
    showNextAlert: 'Show current dangers',
    companyDangerRadiusShown: 'Dangers shown within 50 km',
    companyDangerOutsideHint: 'Nearest danger outside the 50 km radius',
    exportData: 'Export CSV',
    responseChain: 'Response chain',
    responseChainText: 'Check the situation, warn the team, call 110 in immediate danger. Keep reports short, factual and free of unnecessary personal data.',
    recentCompanyAlerts: 'Recent company reports',
    noCompanyAlerts: 'No important company reports in the last 24 hours',
    privateTools: 'Private account',
    memberLocations: 'Current team locations',
    shareMyLocation: 'Share my location',
    focusMember: 'Show',
    lastSeen: 'last seen',
    sharingOn: 'Location is shared',
    sharingOff: 'Location is not shared',
    companyNoMembers: 'Show team locations',
    alertSent: 'Alert has been triggered.',
    alertPoll: 'New alert',
    loginFailed: 'Login failed.',
    loginWrongData: 'Login code or PIN is incorrect.',
    loginRemainingAttempts: '{count} attempts left before a 15 minute lock.',
    loginRemainingAttemptSingle: '1 attempt left before a 15 minute lock.',
    loginLocked: 'Too many wrong entries. Please wait 15 minutes.',
    loginAdminNotified: 'The admin has been informed automatically.',
    police: 'Police',
    hospital: 'Hospital',
    mapPopupReports: 'Reports',
    mapPopupAverage: 'Average',
    funLabels: {
      first_kiss: 'First kiss',
      sport_success: 'Biggest sports success',
      best_recovery: 'Best recovery',
      kind_people: 'Kind people',
      interesting_area: 'Interesting surroundings'
    },
    funSetHint: 'Fun spot set. Now choose a fun symbol.',
    alertTypes: {
      general: 'General alert',
      gun: 'Firearm',
      knife: 'Knife',
      violence: 'Violence',
      mob: 'Mob'
    },
    tickerScores: {
      1: 'Very nice',
      2: 'Nice',
      3: 'Neutral',
      4: 'Not nice',
      5: 'Bad',
      6: 'Current danger'
    },
    scores: {
      1: 'Very good',
      2: 'Good',
      3: 'Neutral',
      4: 'Poor',
      5: 'Very poor'
    }
  }
};

const scoreDefinitions = [1, 2, 3, 4, 5];
const funTags = ['first_kiss', 'sport_success', 'best_recovery', 'kind_people', 'interesting_area'];
const companyAlertTypes = ['gun', 'knife', 'violence', 'mob'];
const COMPANY_DANGER_RADIUS_METERS = 50000;
const GEOLOCATION_OPTIONS = { enableHighAccuracy: false, maximumAge: 120000, timeout: 15000 };
const funIcons = {
  first_kiss: '💋',
  sport_success: '🏆',
  best_recovery: '🌿',
  kind_people: '😊',
  interesting_area: '✨'
};

const map = L.map('map', {
  zoomControl: false,
  preferCanvas: true
}).setView([52.52, 13.405], 12);

L.control.zoom({ position: 'bottomright' }).addTo(map);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

const layers = {
  cells: L.layerGroup().addTo(map),
  effects: L.layerGroup().addTo(map),
  alerts: L.layerGroup().addTo(map),
  dangerView: L.layerGroup().addTo(map),
  emergency: L.layerGroup().addTo(map),
  fun: L.layerGroup().addTo(map),
  pendingRatings: L.layerGroup().addTo(map),
  ink: L.layerGroup().addTo(map),
  people: L.layerGroup().addTo(map),
  arrows: L.layerGroup().addTo(map)
};
// Stable marker identity preserves running animations, keyboard focus and open popups.
const ratingMarkers = new Map();
const pendingRatingMarkers = new Map();
const inkRegionWashes = new Map();
const inkRenderer = L.svg({ padding: 0.5 });

function refreshMapSize() {
  window.requestAnimationFrame(() => map.invalidateSize({ debounceMoveend: true }));
}

if ('ResizeObserver' in window) {
  const mapResize = new ResizeObserver(refreshMapSize);
  mapResize.observe(map.getContainer());
  const header = document.querySelector('.compact-topbar');
  if (header) {
    const headerResize = new ResizeObserver(() => {
      document.documentElement.style.setProperty('--header-space', (header.offsetHeight + 32) + 'px');
    });
    headerResize.observe(header);
  }
}

let userMarker = null;
let latestAlertId = '';
let pollTimer = null;
let deferredInstallPrompt = null;
let hasSuccessfulRating = false;
const debugMode = new URLSearchParams(window.location.search).get('debug') === '1';

const languageToggle = document.getElementById('languageToggle');
const loginButton = document.getElementById('loginButton');
const logoutButton = document.getElementById('logoutButton');
const loginPopover = document.getElementById('loginPopover');
const registeredPanel = document.getElementById('registeredPanel');
const locateBtn = document.getElementById('locateBtn');
const locationDisclosure = document.getElementById('locationDisclosure');
const locationDisclosureDetail = document.getElementById('locationDisclosureDetail');
const installAppButton = document.getElementById('installAppButton');
const offlineNotice = document.getElementById('offlineNotice');
const currentAlertsBtn = document.getElementById('currentAlertsBtn');
const mainDangerBtn = document.getElementById('mainDangerBtn');
const funToggle = document.getElementById('funToggle');
const viewSwitcher = document.getElementById('viewSwitcher');
const submitStatus = document.getElementById('submitStatus');
const locationHelp = document.getElementById('locationHelp');
const sentToast = document.getElementById('sentToast');
const debugStatus = document.getElementById('debugStatus');
const searchForm = document.getElementById('searchForm');
const searchInput = document.getElementById('searchInput');
const searchResults = document.getElementById('searchResults');
const guidanceSearchToggle = document.getElementById('guidanceSearchToggle');
const guidanceSearchMenu = document.getElementById('guidanceSearchMenu');
const guidanceSearchResult = document.getElementById('guidanceSearchResult');
const ratingButtons = document.getElementById('ratingButtons');
const funButtons = document.getElementById('funButtons');
const legendList = document.getElementById('legendList');
const areaSummary = document.getElementById('areaSummary');
const authPanel = document.getElementById('authPanel');
const companyPanel = document.getElementById('companyPanel');
const alertStrip = document.getElementById('alertStrip');
const companyTicker = document.getElementById('companyTicker');
const mapPanel = document.querySelector('.map-panel');
const mapEmptyState = document.getElementById('mapEmptyState');
const reportTicker = document.getElementById('reportTicker');
const consentBanner = document.getElementById('consentBanner');
const comfortConsentInput = document.getElementById('comfortConsentInput');
const necessaryConsentBtn = document.getElementById('necessaryConsentBtn');
const saveConsentBtn = document.getElementById('saveConsentBtn');
const acceptComfortBtn = document.getElementById('acceptComfortBtn');
const cookieSettingsBtn = document.getElementById('cookieSettingsBtn');
const demoNotice = document.getElementById('demoNotice');
const ratingLocationText = document.getElementById('ratingLocationText');
const ratingAvailability = document.getElementById('ratingAvailability');
const ratingCardElement = document.getElementById('ratingCard');

const viewOptions = ['today', 'week', 'month', 'year'];

function updateRatingLocation() {
  if (!ratingLocationText) return;
  const keyBySource = {
    gps: 'ratingLocationGps',
    search: 'ratingLocationSearch',
    map: 'ratingLocationMap'
  };
  ratingLocationText.textContent = state.locationLabel || t(keyBySource[state.locationSource] || 'ratingLocationUnset');
  const hasPlace = Boolean(state.userPos);
  if (ratingAvailability) ratingAvailability.textContent = t(hasPlace ? 'ratingReady' : 'ratingNeedsPlace');
  if (ratingCardElement) ratingCardElement.classList.toggle('is-awaiting-place', !hasPlace);
  document.getElementById('mapRate').classList.toggle('hidden', !hasPlace);
  document.getElementById('ratingLocation').classList.toggle('has-place', hasPlace);
  if (funToggle) funToggle.disabled = !hasPlace;
  renderRatingButtons();
}


function t(key) {
  const lang = texts[state.language];
  return key.split('.').reduce((value, part) => value && value[part], lang) || key;
}

let consentReturnFocus = null;

function showConsentBanner(force = false) {
  const consent = storedConsent();
  if (!force && consent) return;
  comfortConsentInput.checked = consent && consent.comfort === true;
  consentReturnFocus = document.activeElement;
  consentBanner.classList.remove('hidden');
  document.body.classList.add('consent-open');
  window.requestAnimationFrame(() => necessaryConsentBtn.focus());
}

function saveConsent(comfort) {
  localStorage.setItem(CONSENT_KEY, JSON.stringify({
    necessary: true,
    comfort,
    savedAt: new Date().toISOString()
  }));

  if (!comfort) {
    cleanupComfortStorage();
    state.language = 'de';
    state.shareCompanyLocation = true;
  } else {
    rememberComfortValue('sicherodernicht-language', state.language);
    rememberComfortValue('sicherodernicht-share-company-location', state.shareCompanyLocation ? 'on' : 'off');
  }

  consentBanner.classList.add('hidden');
  document.body.classList.remove('consent-open');
  if (consentReturnFocus && typeof consentReturnFocus.focus === 'function') consentReturnFocus.focus();
  consentReturnFocus = null;
  updateTranslations();
}

function applyUserMode() {
  const isCompany = state.user && state.user.role === 'company';
  document.body.classList.toggle('company-mode', isCompany);
  if (!isCompany) {
    state.companyDangerView = false;
    layers.dangerView.clearLayers();
  }
  if (isCompany && state.funMode) {
    state.funMode = false;
    state.pendingFunPos = null;
    layers.fun.clearLayers();
  }
}

function updateLocationDisclosure() {
  if (!locationDisclosureDetail) return;
  locationDisclosureDetail.textContent = state.user && state.user.role === 'company'
    ? t('locationDisclosureCompany')
    : t('locationDisclosureDefault');
}

function setLocationDisclosureStatus(message, expand = false) {
  if (!locationDisclosureDetail) return;
  updateLocationDisclosure();
  // Statusmeldungen ersetzen niemals die Datenschutzinformation.
  if (message) showStatus(message);
}

function showInstallOption() {
  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) return;
  const isIosSafari = (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) && /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);
  if (installAppButton && (deferredInstallPrompt || isIosSafari)) installAppButton.classList.remove('hidden');
}

async function installApp() {
  if (!deferredInstallPrompt) {
    const help = document.getElementById('installHelp');
    help.textContent = t('installIosHint');
    help.classList.remove('hidden');
    return;
  }
  const prompt = deferredInstallPrompt;
  deferredInstallPrompt = null;
  installAppButton.classList.add('hidden');
  try {
    await prompt.prompt();
    await prompt.userChoice;
  } catch (error) {
    debugLog(`Installation: ${errorMessage(error)}`);
  }
}

function scoreColor(score) {
  if (score <= 1.5) return '#00b16a';
  if (score <= 2.5) return '#57c785';
  if (score <= 3.5) return '#ffbf47';
  if (score <= 4.5) return '#f97316';
  return '#ef4444';
}

function circleOpacityForZoom() {
  const zoom = map.getZoom();
  const normalized = Math.max(0, Math.min(1, (zoom - 10) / 8));
  return {
    fillOpacity: Number((0.005 + normalized * 0.34).toFixed(3)),
    opacity: Number((0.04 + normalized * 0.56).toFixed(3))
  };
}

function updateCircleOpacity() {}

function seededUnit(seed) {
  let hash = 2166136261;
  String(seed).split('').forEach((char) => {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  });
  return (hash >>> 0) / 4294967295;
}

function offsetLatLng(lat, lng, northMeters, eastMeters) {
  const latOffset = northMeters / 111320;
  const lngOffset = eastMeters / (111320 * Math.cos((lat * Math.PI) / 180) || 1);
  return [lat + latOffset, lng + lngOffset];
}

function stampForeground(score) {
  return score >= 2.6 && score <= 4.5 ? '#172033' : '#ffffff';
}

function cellsForCurrentZoom(cells) {
  const zoom = map.getZoom();
  if (zoom >= 16) return cells.map((cell) => ({ ...cell, sourceCells: [cell], isCluster: false }));
  const binSize = zoom <= 9 ? 74 : zoom <= 11 ? 62 : 52;
  const buckets = new Map();
  cells.forEach((cell) => {
    const point = map.project([cell.lat, cell.lng], zoom);
    const col = Math.floor(point.x / binSize), row = Math.floor(point.y / binSize);
    let key = `${col}:${row}`;
    // At street level also catch neighbours on opposite sides of a grid line.
    if (zoom >= 14) {
      nearby: for (let x=col-1; x<=col+1; x++) {
        for (let y=row-1; y<=row+1; y++) {
          const other = buckets.get(`${x}:${y}`);
          if (other && Math.abs(other.point.x-point.x)<50 && Math.abs(other.point.y-point.y)<56) {
            key = `${x}:${y}`;
            break nearby;
          }
        }
      }
    }
    const bucket = buckets.get(key) || { weightedScore: 0, count: 0, lat: 0, lng: 0, scoreCounts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, sourceCells: [], lastReportAt: cell.lastReportAt };
    const count = Math.max(1, Number(cell.count) || 1);
    bucket.point ||= point;
    bucket.weightedScore += Number(cell.averageScore) * count;
    bucket.count += count;
    bucket.lat += Number(cell.lat) * count;
    bucket.lng += Number(cell.lng) * count;
    bucket.sourceCells.push(cell);
    Object.keys(bucket.scoreCounts).forEach((score) => {
      bucket.scoreCounts[score] += Number((cell.scoreCounts && cell.scoreCounts[score]) || 0);
    });
    if (new Date(cell.lastReportAt) > new Date(bucket.lastReportAt)) bucket.lastReportAt = cell.lastReportAt;
    buckets.set(key, bucket);
  });
  return [...buckets.values()].map((bucket) => ({
    cellId: bucket.sourceCells.length === 1 ? bucket.sourceCells[0].cellId : '',
    averageScore: bucket.weightedScore / bucket.count,
    count: bucket.count,
    lat: bucket.lat / bucket.count,
    lng: bucket.lng / bucket.count,
    lastReportAt: bucket.lastReportAt,
    scoreCounts: bucket.scoreCounts,
    sourceCells: bucket.sourceCells,
    isCluster: bucket.sourceCells.length > 1,
    radiusMeters: Math.max(...bucket.sourceCells.map(entry => AppInk.radius(entry.radiusMeters))),
    isDemo: bucket.sourceCells.every((entry) => entry.isDemo)
  }));
}

function ratingStampIcon(cell, displayScore) {
  const pin = map.getZoom() >= 15 && !cell.isCluster;
  const size = [48, 44];
  const label = `${t('mapPopupAverage')}: ${displayScore} ${state.language === 'de' ? 'von 5 Sternen' : 'out of 5 stars'}; ${t('mapPopupReports')}: ${cell.count}; ${state.language === 'de' ? 'subjektiver Community-Eindruck, zusammengefasste Region' : 'subjective community impression, aggregated area'}`;
  return iconHtml(
    AppInk.label({ value: displayScore, count: cell.count, isPrivate: cell.count < 3, language: state.language, title: label }),
    pin ? 'ink-region-marker area-pin' : 'ink-region-marker', size, [24, pin ? 54 : 22]
  );
}

function privatePendingRatingIcon(entry) {
  const size = [48, 44];
  const displayScore = Math.max(1, Math.min(5, 6 - Number(entry.score || 3)));
  const waitingFor = Math.max(0, Number(entry.minimumRatings || 3) - Number(entry.currentRatings || 0));
  const title = state.language === 'de'
    ? `Deine Bewertung gespeichert · noch ${waitingFor} bis sichtbar`
    : `Your rating is saved · ${waitingFor} until visible`;
  return iconHtml(
    AppInk.label({ value: displayScore, isPrivate: true, language: state.language, title }),
    map.getZoom() >= 15 ? 'ink-private-marker area-pin' : 'ink-private-marker', size, [24, map.getZoom() >= 15 ? 54 : 22]
  );
}

function renderRegionInk(data) {
  // Geographic washes use the original regions, never the screen-space clusters.
  const regions = (data?.cells || []).map(cell => ({ ...cell, inkKey: `public:${cell.cellId || `${cell.lat}:${cell.lng}`}`, isPrivate: cell.count < 3 }));
  if (!state.legendFilter) state.privatePendingRatings.forEach(entry => regions.push({
    ...entry, inkKey: `private:${entry.cellId}`, isPrivate: true, averageScore: entry.score
  }));
  const visible = new Set();
  regions.forEach(region => {
    const key = region.inkKey;
    const seed = region.cellId || `${region.lat}:${region.lng}`;
    visible.add(key);
    const metres = AppInk.radius(region.radiusMeters);
    const color = AppInk.color(6 - Number(region.averageScore), region.isPrivate);
    const strength = AppInk.freshness(region.lastReportAt);
    const signature = JSON.stringify([region.lat, region.lng, metres, color, region.isPrivate, strength]);
    const cached = inkRegionWashes.get(key);
    if (cached?.signature === signature) return;
    const arriving = state.stampedCellId && (region.cellId === state.stampedCellId || region.sourceCellIds?.includes(state.stampedCellId));
    const shapes = [1, .82, .62].map((scale, index) => {
      // Three faint layers soften the edge; together they cover only about 18%.
      const opacity = [.045, .065, .08][index] * strength;
      const points = AppInk.footprint(region.lat, region.lng, metres, seed, scale);
      const style = { fillColor: color, fillOpacity: opacity };
      const shape = cached?.shapes[index] || L.polygon(points, {
        ...style, stroke: false, interactive: false, renderer: inkRenderer,
        className: `ink-region${arriving ? ' is-ink-arriving' : ''}`
      }).addTo(layers.ink);
      if (cached) shape.setLatLngs(points).setStyle(style);
      shape.getElement()?.style.setProperty('--ink-opacity', String(opacity));
      return shape;
    });
    inkRegionWashes.set(key, { shapes, signature });
  });
  inkRegionWashes.forEach((cached, key) => {
    if (visible.has(key)) return;
    cached.shapes.forEach(shape => layers.ink.removeLayer(shape));
    inkRegionWashes.delete(key);
  });
}

function bindOrUpdateRatingPopup(marker, content, options) {
  // Passing new options to Leaflet.bindPopup replaces even an open popup.
  // Keep the existing instance so its contents follow the updated average.
  if (marker.getPopup()) marker.setPopupContent(content);
  else marker.bindPopup(content, options);
}

function renderPrivatePendingRatings(data) {
  const publishedCellIds = new Set((data?.cells || []).flatMap((cell) => [cell.cellId, ...(cell.sourceCellIds || [])]).filter(Boolean));
  state.privatePendingRatings = state.privatePendingRatings.filter((entry) => !publishedCellIds.has(entry.cellId));
  const entries = state.legendFilter ? [] : state.privatePendingRatings;
  const visibleIds = new Set(entries.map(entry => entry.cellId));
  pendingRatingMarkers.forEach((cached, key) => {
    if (!visibleIds.has(key)) {
      layers.pendingRatings.removeLayer(cached.marker);
      pendingRatingMarkers.delete(key);
    }
  });
  entries.forEach((entry) => {
    const signature = JSON.stringify([entry, state.language, map.getZoom() >= 15]);
    const cached = pendingRatingMarkers.get(entry.cellId);
    if (cached?.signature === signature) return;
    const waitingFor = Math.max(0, Number(entry.minimumRatings || 3) - Number(entry.currentRatings || 0));
    const detail = state.language === 'de'
      ? `<strong>Deine Bewertung ist gespeichert.</strong><br>Sie ist nur auf diesem Gerät sichtbar. Noch ${waitingFor} unabhängige Bewertung${waitingFor === 1 ? '' : 'en'}, dann erscheint die Region öffentlich.`
      : `<strong>Your rating is saved.</strong><br>It is visible only on this device. ${waitingFor} more independent rating${waitingFor === 1 ? '' : 's'} are needed before the area appears publicly.`;
    const marker = cached?.marker || L.marker([entry.lat, entry.lng], {
      icon: privatePendingRatingIcon(entry),
      zIndexOffset: 1000,
      keyboard: true,
      title: state.language === 'de' ? 'Deine noch private Bewertung' : 'Your private pending rating'
    });
    if (cached) marker.setLatLng([entry.lat, entry.lng]).setIcon(privatePendingRatingIcon(entry));
    bindOrUpdateRatingPopup(marker, detail, { maxWidth: 280, maxHeight: 180 });
    marker.addTo(layers.pendingRatings);
    pendingRatingMarkers.set(entry.cellId, { marker, signature });
  });
  renderRegionInk(data);
}

function rememberPrivatePendingRating(result, score, position) {
  if (!position || result.published || result.reviewStatus === 'held') return;
  const entry = {
    cellId: result.cellId || `${position.lat.toFixed(3)}:${position.lng.toFixed(3)}`,
    lat: position.lat,
    lng: position.lng,
    score,
    currentRatings: Number(result.currentRatings || 1),
    minimumRatings: Number(result.minimumRatings || 3),
    radiusMeters: AppInk.radius(result.clusterRadiusMeters)
  };
  const index = state.privatePendingRatings.findIndex((existing) => existing.cellId === entry.cellId);
  if (index >= 0) state.privatePendingRatings[index] = entry;
  else state.privatePendingRatings.push(entry);
}

function ratingReviewPopup(cell, displayScore) {
  const stars = displayScore;
  const starWidth = Math.max(0, Math.min(100, (stars / 5) * 100));
  const counts = cell.scoreCounts || {};
  const rows = [5, 4, 3, 2, 1].map((star) => {
    const appScore = 6 - star;
    const count = Number(counts[appScore] || 0);
    const percent = cell.count ? Math.round((count / cell.count) * 100) : 0;
    return `<div class="review-breakdown-row" aria-label="${star} Sterne: ${percent} Prozent">
      <span>${star}★</span><span class="review-bar"><span style="width:${percent}%"></span></span><span>${percent}%</span>
    </div>`;
  }).join('');
  const heading = state.language === 'de' ? 'Bewertung dieser Region' : 'Rating for this area';
  const reviews = state.language === 'de' ? `${cell.count} ${cell.count === 1 ? 'Bewertung' : 'Bewertungen'}` : `${cell.count} ${cell.count === 1 ? 'rating' : 'ratings'}`;
  const appScale = state.language === 'de' ? 'Community-Bewertung' : 'Community rating';
  const updated = state.language === 'de' ? 'Zuletzt bewertet' : 'Last rated';
  const demoLabel = cell.isDemo
    ? `<p class="review-demo-label">${state.language === 'de' ? 'Beispieldaten – keine echte Lageinformation' : 'Sample data – not real safety information'}</p>`
    : '';
  const radius = AppInk.radius(cell.radiusMeters);
  const privacyNote = cell.isCluster
    ? (state.language === 'de' ? `Mehrere zusammengefasste Regionen in dieser Übersicht. Zoome hinein für die einzelnen Farbfelder mit jeweils etwa ${radius} Metern Umkreis. Die Farben zeigen subjektive Eindrücke, keine genauen Sicherheitsgrenzen.` : `Several aggregated areas in this overview. Zoom in for individual colour washes, each within roughly ${radius} metres. Colours represent subjective impressions, not exact safety boundaries.`)
    : state.language === 'de'
    ? `<strong>Zusammengefasste Region im Umkreis von etwa ${radius} Metern.</strong> Nahe Bewertungen werden auch über Rastergrenzen hinweg gebündelt. Die transparente Farbfläche veranschaulicht den Community-Durchschnitt, keine genaue Sicherheitsgrenze. Kein einzelnes Haus oder Geschäft wird hervorgehoben.`
    : `<strong>Aggregated area within roughly ${radius} metres.</strong> Nearby ratings are combined across grid boundaries. The transparent colour represents the community average, not an exact safety boundary. No individual building or business is singled out.`;
  return `<article class="rating-review-card">
    ${demoLabel}
    <h3>${heading}</h3>
    <div class="review-summary">
      <strong>${stars.toFixed(1)}</strong>
      <span class="review-stars" aria-label="${stars.toFixed(1)} von 5 Sternen"><span aria-hidden="true">★★★★★</span><span class="review-stars-fill" aria-hidden="true" style="width:${starWidth}%">★★★★★</span></span>
    </div>
    <p class="review-count">${reviews}</p>
    <p class="review-privacy-note">${privacyNote}</p>
    <div class="review-breakdown">${rows}</div>
    <dl class="review-facts"><div><dt>${appScale}</dt><dd>${displayScore} / 5</dd></div><div><dt>${updated}</dt><dd>${formatDate(cell.lastReportAt)}</dd></div></dl>
    <p class="review-scale-note">${state.language === 'de' ? '5 Sterne = sehr gut. Subjektiver Community-Eindruck, keine Sicherheitsgarantie.' : '5 stars = very good. Subjective community impression, not a safety guarantee.'}</p>
    ${cell.cellId ? `<button class="review-report-button" type="button" data-report-cell="${escapeHtml(cell.cellId)}">Region zur Prüfung melden</button>` : ''}
  </article>`;
}

function markerDetailLevel() {
  const zoom = map.getZoom();
  if (zoom < 13) return 'far';
  if (zoom < 16) return 'mid';
  return 'near';
}

function markerContent(cell, displayScore) {
  const level = markerDetailLevel();
  const isExcellent = cell.averageScore <= 1.5;
  const isDanger = cell.averageScore >= 4.5;

  if (level === 'far') {
    return {
      className: 'marker-far',
      face: '',
      hint: ''
    };
  }

  if (level === 'mid') {
    return {
      className: 'marker-mid',
      face: isExcellent ? '1' : isDanger ? '5' : Math.round(displayScore),
      hint: ''
    };
  }

  return {
    className: 'marker-near',
    face: isExcellent ? '💃🕺' : isDanger ? '😢' : displayScore,
    hint: `<span class="cell-hint">${cell.count}</span>`
  };
}

function formatDate(value) {
  return new Date(value).toLocaleString(state.language === 'de' ? 'de-DE' : 'en-US');
}

function formatCoords(lat, lng) {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

function formatDistance(meters) {
  if (!Number.isFinite(meters)) return '';
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function safeHexColor(value, fallback = '#2563eb') {
  return /^#[0-9a-f]{6}$/i.test(String(value || '').trim()) ? String(value).trim() : fallback;
}

function showStatus(message) {
  submitStatus.textContent = message;
}

function showLocationHelp(message) {
  if (!locationHelp) return;
  locationHelp.textContent = message;
  locationHelp.classList.remove('hidden');
}

function hideLocationHelp() {
  if (!locationHelp) return;
  locationHelp.classList.add('hidden');
}

function updateOfflineNotice() {
  if (!offlineNotice) return;
  offlineNotice.classList.toggle('hidden', navigator.onLine !== false);
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js')
      .then((registration) => {
        registration.update().catch(() => {});
        if (registration.waiting) {
          registration.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
        registration.addEventListener('updatefound', () => {
          const worker = registration.installing;
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              worker.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });
      })
      .catch((error) => {
        console.warn('Service Worker konnte nicht registriert werden.', error);
      });
  });
}

function loginFeedbackMessage(error) {
  if (!error) return t('loginFailed');
  const parts = [];
  if (error.status === 429) {
    parts.push(t('loginLocked'));
  } else if (error.status === 401) {
    parts.push(t('loginWrongData'));
  } else {
    parts.push(errorMessage(error));
  }

  if (typeof error.remainingAttempts === 'number' && error.remainingAttempts > 0) {
    parts.push(
      error.remainingAttempts === 1
        ? t('loginRemainingAttemptSingle')
        : t('loginRemainingAttempts').replace('{count}', String(error.remainingAttempts))
    );
  }

  if (error.retryAfterMinutes) {
    parts.push(`${error.retryAfterMinutes} Min.`);
  }

  if (error.adminNotified) {
    parts.push(t('loginAdminNotified'));
  }

  return parts.join(' ');
}

function showLocationProblem(message) {
  const shortMessage = message.length > 110 ? `${message.split('.')[0]}.` : message;
  showStatus(shortMessage);
  showLocationHelp(message);
}

function showSentToast(message) {
  if (!sentToast) return;
  const statusRect = submitStatus.getBoundingClientRect();
  // One textual confirmation in view is enough; the toast is the off-screen fallback.
  if (statusRect.width > 0 && statusRect.height > 0 && statusRect.top >= 0 && statusRect.bottom <= window.innerHeight - 90) {
    sentToast.classList.remove('is-visible');
    return;
  }
  sentToast.textContent = message;
  sentToast.classList.remove('hidden', 'is-visible');
  void sentToast.offsetWidth;
  sentToast.classList.add('is-visible');
  window.setTimeout(() => {
    sentToast.classList.remove('is-visible');
  }, 2000);
}

function ratingFeedbackRegion(position, result = {}) {
  const cell = (state.mapData?.cells || []).find(entry => entry.cellId === result.cellId || entry.sourceCellIds?.includes(result.cellId));
  return cell || { ...position, cellId: result.cellId || 'local', radiusMeters: AppInk.radius(result.clusterRadiusMeters) };
}

function mapFeedbackPoint(position, result = {}, button = null) {
  const viewport = { width: window.innerWidth, height: window.innerHeight, bottomInset: window.innerWidth > 900 ? 100 : 180 };
  if (position && mapPanel) {
    const region = ratingFeedbackRegion(position, result);
    const rect = map.getContainer().getBoundingClientRect();
    const point = map.latLngToContainerPoint([region.lat, region.lng]);
    const exact = { x: rect.left + point.x, y: rect.top + point.y };
    const target = AppMotion.feedbackTarget(exact, rect, viewport);
    // Never stamp a different map location just to fit a decorative animation.
    if (target && Math.abs(target.x - exact.x) < 1 && Math.abs(target.y - exact.y) < 1) return { ...exact, onMap: true, region };
  }
  // On small screens keep confirmation near the action; never scroll the user away.
  if (button) {
    const buttonRect = button.getBoundingClientRect();
    if (buttonRect.top >= 0 && buttonRect.bottom <= viewport.height) {
      return { x: buttonRect.left + buttonRect.width / 2, y: buttonRect.top + buttonRect.height / 2 };
    }
  }
  const rect = ratingCardElement.getBoundingClientRect();
  const preferred = { x: rect.left + rect.width / 2, y: rect.top + 90 };
  return AppMotion.feedbackTarget(preferred, rect, viewport)
    || AppMotion.feedbackTarget(preferred, { left: 0, top: 0, right: viewport.width, bottom: viewport.height }, viewport);
}

function showMapRatingStamp(score, position, result = {}, target = mapFeedbackPoint(position, result)) {
  if (!target) return;
  activeStampCleanup?.();
  const displayScore = Math.max(1, Math.min(5, 6 - Number(score || 3)));
  const published = result.published === true;
  const count = Number(result.currentRatings || 0);
  const minimum = Number(result.minimumRatings || 3);
  const detail = result.reviewStatus === 'held'
    ? (state.language === 'de' ? 'Gespeichert · wird geprüft' : 'Saved · under review')
    : published
    ? (state.language === 'de' ? 'Jetzt auf der Karte sichtbar' : 'Now visible on the map')
    : state.language === 'de'
      ? `Gespeichert · ${Math.max(0, minimum - count)} bis sichtbar`
      : `Saved · ${Math.max(0, minimum - count)} until visible`;
  const impact = document.createElement('span');
  impact.className = `rating-map-stamp-feedback ${published ? 'is-published' : 'is-private'}${target.onMap ? '' : ' is-action-feedback'}`;
  impact.setAttribute('aria-hidden', 'true');
  let container = impact;
  let radiusPixels = 44;
  const region = target.region || {};
  if (target.onMap) {
    const rect = map.getContainer().getBoundingClientRect();
    const center = map.latLngToContainerPoint([region.lat, region.lng]);
    const edge = map.latLngToContainerPoint(offsetLatLng(region.lat, region.lng, 0, AppInk.radius(region.radiusMeters)));
    radiusPixels = Math.hypot(edge.x - center.x, edge.y - center.y);
    container = document.createElement('span');
    container.className = 'ink-feedback-clip';
    container.setAttribute('aria-hidden', 'true');
    Object.assign(container.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
    container.appendChild(impact);
    impact.style.setProperty('--rating-impact-x', `${target.x - rect.left}px`);
    impact.style.setProperty('--rating-impact-y', `${target.y - rect.top}px`);
  } else {
    impact.style.setProperty('--rating-impact-x', `${target.x}px`);
    impact.style.setProperty('--rating-impact-y', `${target.y}px`);
  }
  const inkValue = Number.isFinite(Number(region.averageScore)) ? 6 - Number(region.averageScore) : displayScore;
  impact.style.setProperty('--ink-color', AppInk.color(inkValue, !published));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  impact.innerHTML = `<span class="rating-map-stamp-face" aria-hidden="true">${AppStamps.markup({ value: displayScore, isPrivate: !published, count, language: state.language, animate: true })}</span>${reducedMotion ? '' : AppInk.glitter(region.cellId || result.cellId || 'local', radiusPixels, Boolean(target.onMap))}<span class="rating-map-stamp-label">${escapeHtml(detail)}</span>`;
  impact.setAttribute('data-ink-phase', 'stamp');
  impact.addEventListener('animationend', event => {
    if (event.animationName === 'stampToGlitter') impact.setAttribute('data-ink-phase', 'settling');
  });
  document.body.appendChild(container);
  const remove = () => {
    container.remove();
    window.clearTimeout(timer);
    window.removeEventListener('scroll', remove);
    window.removeEventListener('resize', remove);
    map.off('movestart', remove);
    if (activeStampCleanup === remove) activeStampCleanup = null;
  };
  const timer = window.setTimeout(remove, reducedMotion ? 3400 : 5600);
  activeStampCleanup = remove;
  window.addEventListener('scroll', remove, { passive: true, once: true });
  window.addEventListener('resize', remove, { passive: true, once: true });
  map.once('movestart', remove);
}
let activeStampCleanup = null;
let pendingMapInkCleanup = null;
async function showSentInk(button, message = 'Meldung gesendet', score = 3, position = state.userPos, result = {}) {
  showStatus(message);
  showSentToast(message);
  pendingMapInkCleanup?.();
  const target = mapFeedbackPoint(position, result, button);
  showMapRatingStamp(score, position, result, target);
  if (target?.onMap || !position || typeof mapPanel === 'undefined' || !mapPanel) return;
  // Do not pull the user away from the controls. Replay at the real region when
  // they bring the map into view; discard stale celebrations after 30 seconds.
  let idleTimer;
  const cleanup = () => {
    window.clearTimeout(idleTimer);
    window.clearTimeout(expiry);
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    map.off('moveend', schedule);
    if (pendingMapInkCleanup === cleanup) pendingMapInkCleanup = null;
  };
  const reveal = () => {
    const mapTarget = mapFeedbackPoint(position, result);
    if (!mapTarget?.onMap) return;
    cleanup();
    showMapRatingStamp(score, position, result, mapTarget);
  };
  const schedule = () => {
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(reveal, 180);
  };
  const expiry = window.setTimeout(cleanup, 30000);
  pendingMapInkCleanup = cleanup;
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  map.on('moveend', schedule);
}

function showRatingSentFeedback(button, message = 'Meldung gesendet', score = 3, position = state.userPos, result = {}) {
  if (state.user && state.user.role === 'company') {
    showStatus(message);
    showSentToast(message);
    return Promise.resolve();
  }
  return showSentInk(button, message, score, position, result);
}

function debugLog(message) {
  if (!debugMode) {
    console.debug(`[sicherodernicht] ${message}`);
    return;
  }
  if (!debugStatus) return;
  const stamp = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  debugStatus.textContent = `${stamp} · ${message}`;
  debugStatus.classList.remove('hidden');
}

function errorMessage(error) {
  if (!error) return 'Unbekannter Fehler';
  if (typeof error === 'string') return error;
  return error.error || error.message || `HTTP ${error.status || '?'}`;
}

function isEmbeddedFrame() {
  try {
    return window.self !== window.top;
  } catch (error) {
    return true;
  }
}

function geolocationErrorMessage(error) {
  if (isEmbeddedFrame()) return t('locationFrameHint');
  if (!error) return t('locateError');
  if (error.code === 1) return t('locationPermissionDenied');
  if (error.code === 2) return t('locationUnavailable');
  if (error.code === 3) return t('locationTimeout');
  return error.message || t('locateError');
}

function geolocationDebugMessage(prefix, error) {
  const code = error && error.code ? error.code : '?';
  const message = error && error.message ? error.message : geolocationErrorMessage(error);
  return `${prefix}: Fehlercode ${code} · ${message}`;
}

function iconHtml(content, className, size = [70, 70], anchor = [35, 35]) {
  return L.divIcon({
    className,
    html: content,
    iconSize: size,
    iconAnchor: anchor
  });
}

function distanceMeters(lat1, lng1, lat2, lng2) {
  const toRad = (value) => (value * Math.PI) / 180;
  const earthRadius = 6371000;
  const latDiff = toRad(lat2 - lat1);
  const lngDiff = toRad(lng2 - lng1);
  const a =
    Math.sin(latDiff / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(lngDiff / 2) ** 2;
  return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function bearingDeg(start, end) {
  const y = Math.sin((end.lng - start.lng) * Math.PI / 180) * Math.cos(end.lat * Math.PI / 180);
  const x =
    Math.cos(start.lat * Math.PI / 180) * Math.sin(end.lat * Math.PI / 180) -
    Math.sin(start.lat * Math.PI / 180) * Math.cos(end.lat * Math.PI / 180) * Math.cos((end.lng - start.lng) * Math.PI / 180);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function pointBetween(start, end, fraction) {
  return {
    lat: start.lat + (end.lat - start.lat) * fraction,
    lng: start.lng + (end.lng - start.lng) * fraction
  };
}

function updateTranslations() {
  document.documentElement.lang = state.language;
  const english = state.language === 'en';
  document.getElementById('incidentClose').setAttribute('aria-label',english?'Close':'Schließen');
  document.querySelector('.mobile-action-dock').setAttribute('aria-label',english?'Quick navigation':'Schnellnavigation');
  viewSwitcher.setAttribute('aria-label',english?'Rating period':'Bewertungszeitraum');
  updateDestinationShortcut();
  locateBtn.setAttribute('aria-label', english ? 'Allow my location and centre the map' : 'Mein Standort freigeben und Karte zentrieren');
  searchInput.setAttribute('aria-label', english ? 'Search for a place or address' : 'Ort oder Adresse suchen');
  document.querySelector('label[for="searchInput"]').textContent = english ? 'Search for a place or address' : 'Ort oder Adresse suchen';
  document.getElementById('map').setAttribute('aria-label', english ? 'Community map with aggregated ratings' : 'Community-Karte mit zusammengefassten Bewertungen');
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    const value = t(node.dataset.i18n);
    if (node.dataset.i18n === 'dangerCallout') {
      node.innerHTML = value;
      return;
    }
    node.textContent = value;
  });
  applyUserMode();
  updateLocationDisclosure();
  searchInput.placeholder = t('searchPlaceholder');
  languageToggle.innerHTML = state.language === 'de' ? '<span>🇩🇪</span><span>DE</span>' : '<span>🇬🇧</span><span>EN</span>';
  languageToggle.setAttribute('aria-label', state.language === 'de' ? 'Switch to English' : 'Zu Deutsch wechseln');
  loginButton.textContent = state.user ? state.user.name : 'Login';
  renderViewSwitcher();
  renderLegend();
  renderRatingButtons();
  renderFunButtons();
  updateFunToggleState();
  updateDangerButtonState();
  updateSecurityInviteState();
  renderLoginPopover();
  renderAuthPanel();
  renderReportTicker();
  renderCompanyTicker();
  renderAreaSummary();
  renderGuidanceSearch();
  updateOfflineNotice();
  updateRatingLocation();
  refreshMapSize();
}

function updateSecurityInviteState() {
  const scanTitle = document.querySelector('.security-scan-title');
  if (scanTitle) {
    scanTitle.dataset.scan = scanTitle.textContent.trim();
  }
}

function updateFunToggleState() {
  const question = document.querySelector('.rating-question');
  if (question) question.textContent = t(state.funMode ? 'funQuestion' : 'ratingQuestion');
  document.body.classList.toggle('fun-mode-active', state.funMode);
  funToggle.classList.toggle('is-active', state.funMode);
  funToggle.setAttribute('aria-expanded', state.funMode ? 'true' : 'false');

  const hint = funToggle.querySelector('.fun-invite-sub');
  const arrow = funToggle.querySelector('.fun-invite-arrow');
  if (hint) {
    hint.textContent = state.funMode ? t('funModeHintOpen') : t('funModeHint');
  }
  if (arrow) {
    arrow.textContent = state.funMode ? '⌃' : '⌄';
  }
}

function updateDangerButtonState() {
  const note = mainDangerBtn.querySelector('.score-note');
  mainDangerBtn.classList.toggle('is-locked', !state.user);
  if (note) {
    note.textContent = state.user ? t('alertHint') : t('dangerOnly');
  }
}

async function toggleCompanyLocationSharing() {
  state.shareCompanyLocation = !state.shareCompanyLocation;
  rememberComfortValue('sicherodernicht-share-company-location', state.shareCompanyLocation ? 'on' : 'off');
  renderAuthPanel();

  if (!state.shareCompanyLocation && state.token) {
    await api('/api/location', {
      method: 'POST',
      body: JSON.stringify({ token: state.token, share: false })
    }).catch(() => {});
    await loadProfile().catch(() => {});
    showStatus(t('sharingOff'));
    return;
  }

  if (state.shareCompanyLocation && state.token && state.userPos) {
    await api('/api/location', {
      method: 'POST',
      body: JSON.stringify({ token: state.token, lat: state.userPos.lat, lng: state.userPos.lng, share: true })
    }).catch(() => {});
    await loadProfile().catch(() => {});
  }
  showStatus(state.shareCompanyLocation ? t('sharingOn') : t('sharingOff'));
}

function currentDangerAlerts() {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  return ((state.mapData && state.mapData.alerts) || [])
    .filter((entry) => new Date(entry.createdAt).getTime() >= cutoff)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function currentDangerAlertsWithDistance(center) {
  return currentDangerAlerts()
    .map((entry) => ({
      ...entry,
      distance: distanceMeters(center.lat, center.lng, entry.lat, entry.lng)
    }))
    .sort((a, b) => a.distance - b.distance);
}

function legendFilterPoints(data) {
  if (!data) return [];
  const cellPoints = (data.cells || []).map((entry) => ({
    lat: entry.lat,
    lng: entry.lng,
    kind: 'cell'
  }));
  const alertPoints = (data.alerts || []).map((entry) => ({
    lat: entry.lat,
    lng: entry.lng,
    kind: 'alert'
  }));
  return [...cellPoints, ...alertPoints].filter((entry) => Number.isFinite(entry.lat) && Number.isFinite(entry.lng));
}

function zoomForRadiusFrom(center, target) {
  const mapSize = map.getSize();
  const availablePixels = Math.max(90, Math.min(mapSize.x, mapSize.y) * 0.43);

  for (let zoom = 18; zoom >= 3; zoom -= 1) {
    const centerPoint = map.project([center.lat, center.lng], zoom);
    const targetPoint = map.project([target.lat, target.lng], zoom);
    if (centerPoint.distanceTo(targetPoint) <= availablePixels) {
      return zoom;
    }
  }

  return 3;
}

function focusLegendFilterAroundUser(data) {
  const points = legendFilterPoints(data);
  if (!points.length) {
    showStatus(t('filterNoResults'));
    return;
  }

  const currentCenter = map.getCenter();
  const center = state.userPos || { lat: currentCenter.lat, lng: currentCenter.lng };
  const nearest = points
    .map((entry) => ({
      ...entry,
      distance: distanceMeters(center.lat, center.lng, entry.lat, entry.lng)
    }))
    .sort((a, b) => a.distance - b.distance)[0];
  const zoom = Math.min(18, Math.max(3, zoomForRadiusFrom(center, nearest)));
  map.setView([center.lat, center.lng], zoom, { animate: true });
  showStatus(`${t('filterNearestShown')} ${formatDistance(nearest.distance)}`);
}

function companyDangerBounds(center) {
  const latDelta = COMPANY_DANGER_RADIUS_METERS / 111320;
  const lngDelta = COMPANY_DANGER_RADIUS_METERS / (111320 * Math.max(Math.cos((center.lat * Math.PI) / 180), 0.2));
  return L.latLngBounds(
    [center.lat - latDelta, center.lng - lngDelta],
    [center.lat + latDelta, center.lng + lngDelta]
  );
}

function edgeLatLngToward(center, target) {
  const size = map.getSize();
  const centerPoint = map.latLngToContainerPoint([center.lat, center.lng]);
  const targetPoint = map.latLngToContainerPoint([target.lat, target.lng]);
  const dx = targetPoint.x - centerPoint.x;
  const dy = targetPoint.y - centerPoint.y;
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return L.latLng(center.lat, center.lng);

  const margin = 38;
  const scales = [];
  if (dx > 0) scales.push((size.x - margin - centerPoint.x) / dx);
  if (dx < 0) scales.push((margin - centerPoint.x) / dx);
  if (dy > 0) scales.push((size.y - margin - centerPoint.y) / dy);
  if (dy < 0) scales.push((margin - centerPoint.y) / dy);

  const scale = Math.min(...scales.filter((value) => value > 0 && Number.isFinite(value)));
  if (!Number.isFinite(scale)) return L.latLng(center.lat, center.lng);
  const point = L.point(
    Math.min(size.x - margin, Math.max(margin, centerPoint.x + dx * scale)),
    Math.min(size.y - margin, Math.max(margin, centerPoint.y + dy * scale))
  );
  return map.containerPointToLatLng(point);
}

function renderCompanyDangerViewLayer() {
  layers.dangerView.clearLayers();
  if (!state.companyDangerView || !state.user || state.user.role !== 'company' || !state.userPos) return;

  const alerts = currentDangerAlertsWithDistance(state.userPos);
  const inRadius = alerts.filter((entry) => entry.distance <= COMPANY_DANGER_RADIUS_METERS);
  const nearestOutside = alerts.find((entry) => entry.distance > COMPANY_DANGER_RADIUS_METERS);

  L.circle([state.userPos.lat, state.userPos.lng], {
    radius: COMPANY_DANGER_RADIUS_METERS,
    color: '#dc2626',
    weight: 1.5,
    opacity: 0.55,
    fillColor: '#ef4444',
    fillOpacity: 0.035,
    interactive: false
  }).addTo(layers.dangerView);

  inRadius.forEach((entry) => {
    const marker = L.marker([entry.lat, entry.lng], {
      icon: iconHtml(
        '<div class="danger-pin"><span class="danger-pin-head"><span>!</span></span><span class="danger-pin-point"></span></div>',
        'danger-focus-marker',
        [48, 62],
        [24, 58]
      )
    });
    marker.bindPopup(`
      <strong>${t(`alertTypes.${entry.alertType}`) || t('alertTypes.general')}</strong><br>
      ${formatDate(entry.createdAt)}<br>
      ${formatDistance(entry.distance)} ${state.language === 'de' ? 'entfernt' : 'away'}<br>
      ${escapeHtml(entry.note || '')}
    `);
    marker.addTo(layers.dangerView);
  });

  if (nearestOutside) {
    const arrowLatLng = edgeLatLngToward(state.userPos, nearestOutside);
    const bearing = bearingDeg(state.userPos, nearestOutside);
    const marker = L.marker(arrowLatLng, {
      icon: iconHtml(
        `<div class="danger-edge-arrow" style="--bearing:${bearing}deg"><span>➤</span></div>`,
        'danger-arrow-marker',
        [46, 46],
        [23, 23]
      )
    });
    marker.bindPopup(`
      <strong>${t('companyDangerOutsideHint')}</strong><br>
      ${t(`alertTypes.${nearestOutside.alertType}`) || t('alertTypes.general')}<br>
      ${formatDistance(nearestOutside.distance)}
    `);
    marker.addTo(layers.dangerView);
  }
}

function updateCurrentAlertsButton() {
  const isCompany = state.user && state.user.role === 'company';
  const alerts = currentDangerAlerts();
  currentAlertsBtn.classList.toggle('hidden', !isCompany || !alerts.length);
  if (!isCompany || !alerts.length) return;

  const label = alerts.length === 1 ? t('currentAlertSingular') : t('currentAlertPlural');
  currentAlertsBtn.textContent = `${alerts.length} ${label}`;
  currentAlertsBtn.disabled = false;
}

function playCompanyAlertSound() {
  if (!state.user || state.user.role !== 'company') return;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;

  const context = new AudioContext();
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.18, context.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.42);
  gain.connect(context.destination);

  [0, 0.16].forEach((offset) => {
    const oscillator = context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, context.currentTime + offset);
    oscillator.connect(gain);
    oscillator.start(context.currentTime + offset);
    oscillator.stop(context.currentTime + offset + 0.12);
  });

  window.setTimeout(() => context.close().catch(() => {}), 700);
}

function focusNextCurrentAlert() {
  const alerts = currentDangerAlerts();
  if (!alerts.length) {
    showStatus(t('noCurrentAlerts'));
    updateCurrentAlertsButton();
    return;
  }

  state.currentAlertIndex = (state.currentAlertIndex + 1) % alerts.length;
  const alert = alerts[state.currentAlertIndex];
  map.flyTo([alert.lat, alert.lng], Math.max(map.getZoom(), 16), { duration: 0.65 });
  showStatus(`${t('alertPoll')}: ${t(`alertTypes.${alert.alertType}`) || t('alertTypes.general')}`);
  if (mapPanel) mapPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function getCurrentPositionOnce() {
  if (state.userPos) return Promise.resolve(state.userPos);
  if (!navigator.geolocation) {
    showLocationProblem(t('locateError'));
    return Promise.resolve(null);
  }
  if (!window.isSecureContext && location.hostname !== 'localhost') {
    showLocationProblem(t('secureContext'));
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        hideLocationHelp();
        setUserPosition(position.coords.latitude, position.coords.longitude, false, true, true, 'gps');
        resolve(state.userPos);
      },
      (error) => {
        const message = geolocationErrorMessage(error);
        debugLog(geolocationDebugMessage('Standort einmalig', error));
        showLocationProblem(message);
        resolve(null);
      },
      GEOLOCATION_OPTIONS
    );
  });
}

async function ensureUserPosition() {
  if (state.userPos) return state.userPos;
  showStatus(t('locateMe'));
  const position = await getCurrentPositionOnce();
  if (position) {
    centerOnUser(position.lat, position.lng);
    await loadAreaSummary();
    return position;
  }
  showStatus(t('mapCenterFallback'));
  return null;
}

async function showCompanyDangerView() {
  if (!state.user || state.user.role !== 'company') {
    showStatus(t('companyOnlyEmergency'));
    return;
  }

  if (state.legendFilter) {
    stopLegendFilter(false);
  }

  const center = await getCurrentPositionOnce();
  if (!center) return;

  state.companyDangerView = true;
  const alerts = currentDangerAlertsWithDistance(center);
  const inRadius = alerts.filter((entry) => entry.distance <= COMPANY_DANGER_RADIUS_METERS);
  map.fitBounds(companyDangerBounds(center), { padding: [30, 30], animate: true });
  renderMap();
  window.setTimeout(renderCompanyDangerViewLayer, 320);
  if (mapPanel) mapPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  showStatus(`${inRadius.length} ${t('companyDangerRadiusShown')}`);
}

let reportTickerMarkup = '';
function renderReportTicker() {
  const meaningfulItems = state.tickerItems.filter((item) => item.categoryType !== 'summary' || Number(item.count) > 0);
  if (!meaningfulItems.length) {
    reportTicker.classList.remove('hidden');
    reportTicker.innerHTML = '<p class="sidebar-empty-state"><span aria-hidden="true">◌</span><strong>Noch keine aktuellen Community-Bewertungen</strong><small>Sobald genügend Beiträge vorliegen, erscheinen hier die neuesten Entwicklungen.</small></p>';
    reportTickerMarkup = '';
    return;
  }

  const tickerCategory = (item) => {
    if (item.categoryType === 'summary' && item.score) {
      const label = item.score === 6 ? t(`tickerScores.${item.score}`) : t(`scores.${item.score}`);
      const category = label.charAt(0).toLowerCase() + label.slice(1);
      return `${t('reportPlural')} ${category}: ${item.count}`;
    }
    if (item.categoryType === 'score' && item.score) {
      return `${item.score} - ${t(`scores.${item.score}`)}`;
    }
    if (item.categoryType === 'alert') {
      if (item.alertType === 'general') {
        return `6 - ${t('alertTypes.general')}`;
      }
      return `${t('emergency')} - ${t(`alertTypes.${item.alertType}`)}`;
    }
    return item.label || '';
  };

  const repeated = [...meaningfulItems, ...meaningfulItems];
  reportTicker.classList.remove('hidden');
  const markup = `
    <div class="report-ticker-track">
      ${repeated
        .map(
          (item) => `
            <span class="report-chip ${item.isCritical ? 'is-critical' : ''}">
              <strong>${escapeHtml(tickerCategory(item))}</strong>
              ${item.categoryType === 'summary' ? `<span class="report-time">${t('todayMode')}</span>` : `<span>${escapeHtml(item.place || item.message || t('noAreaData'))}</span><span class="report-time">${formatDate(item.createdAt)}</span>`}
            </span>
          `
        )
        .join('')}
    </div>
  `;
  if (reportTickerMarkup !== markup) {
    reportTicker.innerHTML = markup;
    reportTickerMarkup = markup;
  }
}

function renderLoginPopover() {
  if (state.user) {
    loginPopover.classList.add('hidden');
    loginPopover.innerHTML = '';
    return;
  }

  const savedCode = hasComfortConsent() ? localStorage.getItem('sicherodernicht-login-code') || '' : '';
  localStorage.removeItem('sicherodernicht-login-pin');
  const hasSavedLogin = Boolean(savedCode);

  loginPopover.innerHTML = `
    <p class="login-register-intro">${t('loginIntro')}</p>
    <div class="login-mode-switch" role="tablist" aria-label="Login oder Registrierung">
      <button id="loginModeLogin" class="login-mode-tab ${state.loginMode === 'login' ? 'is-active' : ''}" type="button">${t('loginTab')}</button>
      <button id="loginModeRegister" class="login-mode-tab ${state.loginMode === 'register' ? 'is-active' : ''}" type="button">${t('registerTab')}</button>
    </div>
    <div class="login-mode-panel ${state.loginMode === 'login' ? '' : 'hidden'}" id="loginModePanel">
      <div class="login-grid">
        <input id="loginCode" placeholder="${t('loginCode')}" autocomplete="username" value="${savedCode}" />
        <input id="loginPin" placeholder="${t('loginPin')}" autocomplete="current-password" inputmode="text" />
        <label class="remember-login">
          <input id="rememberLogin" type="checkbox" ${hasSavedLogin ? 'checked' : ''} />
          <span>${t('rememberLogin')}</span>
        </label>
        <button id="loginSubmit" class="primary-button" type="button">${t('loginSubmit')}</button>
      </div>
    </div>
    <div class="login-mode-panel ${state.loginMode === 'register' ? '' : 'hidden'}" id="registerModePanel">
      <p class="login-register-intro">${t('registerIntro')}</p>
      <div class="login-grid">
        <input id="registerName" placeholder="${t('registerName')}" autocomplete="name" />
        <input id="registerCode" placeholder="${t('registerCode')}" autocomplete="username" autocapitalize="off" spellcheck="false" />
        <small class="login-field-hint">${t('registerCodeHint')}</small>
        <input id="registerPin" placeholder="${t('registerPin')}" inputmode="text" autocapitalize="off" spellcheck="false" />
        <small class="login-field-hint">${t('registerPinHint')}</small>
        <input id="registerEmail" placeholder="${t('registerEmail')}" autocomplete="email" inputmode="email" />
        <small class="login-field-hint">${t('registerEmailHint')}</small>
        <label class="remember-login newsletter-optin">
          <input id="registerNewsletter" type="checkbox" />
          <span>${t('registerNewsletter')}</span>
        </label>
        <small class="login-field-hint">${t('registerNewsletterDoi')}</small>
        <button id="registerSubmit" class="primary-button" type="button">${t('registerSubmit')}</button>
      </div>
    </div>
  `;

  const submit = document.getElementById('loginSubmit');
  if (submit) {
    submit.addEventListener('click', submitLogin);
  }
  const registerSubmit = document.getElementById('registerSubmit');
  if (registerSubmit) {
    registerSubmit.addEventListener('click', submitRegistration);
  }
  const loginModeButton = document.getElementById('loginModeLogin');
  if (loginModeButton) {
    loginModeButton.addEventListener('click', () => {
      state.loginMode = 'login';
      renderLoginPopover();
    });
  }
  const registerModeButton = document.getElementById('loginModeRegister');
  if (registerModeButton) {
    registerModeButton.addEventListener('click', () => {
      state.loginMode = 'register';
      renderLoginPopover();
    });
  }
}

function renderViewSwitcher() {
  viewSwitcher.innerHTML = '';


  viewOptions.forEach((view) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `view-button ${state.currentView === view ? 'is-active' : ''}`;
    button.setAttribute('aria-pressed', state.currentView === view ? 'true' : 'false');
    const periods = state.language==='de' ? ['24 Std.','7 Tage','30 Tage','1 Jahr'] : ['24 h','7 days','30 days','1 year'];
    button.textContent = periods[viewOptions.indexOf(view)];
    button.setAttribute('aria-label',button.textContent);
    button.addEventListener('click', () => setView(view));
    viewSwitcher.appendChild(button);
  });
}

function renderLegend() {
  legendList.innerHTML = '';
  [...scoreDefinitions, ...(IS_PUBLIC_APP ? [] : [6])].forEach((score) => {
    const remaining = state.legendFilter && state.legendFilter.score === score ? state.legendFilter.remaining : 0;
    const item = document.createElement('div');
    item.className = `legend-item ${remaining ? 'is-filtering' : ''}`;
    item.innerHTML = `
      <span class="legend-badge">
        <span class="legend-swatch legend-${score}" aria-hidden="true"></span>
      </span>
      <span>${score === 6 ? t('tickerScores.6') : t(`scores.${score}`)}</span>
      <button type="button" class="legend-show-button" data-filter-score="${score}" aria-label="${t('showOnMap')}: ${t('scores.'+score)}">
        ${remaining ? `${remaining}s` : t('showOnMap')}
      </button>
    `;
    legendList.appendChild(item);
  });

  legendList.querySelectorAll('.legend-show-button').forEach((button) => {
    button.addEventListener('click', () => startLegendFilter(Number(button.dataset.filterScore)).catch(() => {
      showStatus(t('connectionUnavailable'));
    }));
  });
}

function moodFace(score) {
  const mouths = ['M8 18Q16 30 24 18Z', 'M9 19Q16 26 23 19', 'M11 21H21', 'M10 23Q16 17 22 23', 'M9 24Q16 13 23 24'];
  const eyes = score === 1 ? '<path d="M8 13q3-5 6 0m4 0q3-5 6 0"/>'
    : '<circle cx="11" cy="13" r="1" /><circle cx="21" cy="13" r="1"/>';
  return `<svg class="mood-face" aria-hidden="true" width="36" height="36" viewBox="0 0 32 32" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"><circle cx="16" cy="16" r="15" fill="var(--mood)" stroke="none"/>${eyes}<path d="${mouths[score-1]}"/></svg>`;
}

function renderRatingButtons() {
  ratingButtons.innerHTML = '';
  const hasPlace = Boolean(state.userPos);
  scoreDefinitions.forEach((score) => {
    const stars = 6 - score;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `score-button score-${score}`;
    button.dataset.label = t(`scores.${score}`);
    button.dataset.score = score;
    button.disabled = state.savingRating || (state.ratingLocks[score] || 0) > Date.now();
    button.setAttribute('aria-disabled', String(button.disabled));
    if (!hasPlace) button.title = t('ratingLocationUnset');
    const unit = state.language === 'en' ? (stars === 1 ? 'star' : 'stars') : (stars === 1 ? 'Stern' : 'Sterne');
    button.setAttribute('aria-label', `${t('quickRate')}: ${stars} ${unit} – ${t(`scores.${score}`)}`);
    button.innerHTML = `${moodFace(score)}<span class="score-stars" aria-hidden="true">${stars}★</span><span class="score-choice-label">${escapeHtml(t(`scores.${score}`))}</span>`;
    button.addEventListener('click', () => submitRating(score));
    ratingButtons.appendChild(button);
  });
}

function ratingButtonForScore(score) {
  return ratingButtons.querySelector(`[data-score="${score}"]`) || document.querySelector(`[data-company-score="${score}"]`);
}

function setRatingButtonLocked(score, locked) {
  const button = ratingButtonForScore(score);
  if (!button) return;
  button.classList.toggle('is-sending', locked);
  button.disabled = locked || state.savingRating;
  button.setAttribute('aria-disabled', String(button.disabled));
}

function lockRatingScore(score) {
  const now = Date.now();
  if (state.ratingLocks[score] && state.ratingLocks[score] > now) {
    debugLog(`Bewertung ${score}: Doppel-Tap lokal geblockt`);
    showStatus('Meldung wird bereits gesendet');
    return false;
  }
  state.ratingLocks[score] = now + 2500;
  setRatingButtonLocked(score, true);
  window.setTimeout(() => {
    if (state.ratingLocks[score] <= Date.now()) {
      delete state.ratingLocks[score];
      setRatingButtonLocked(score, false);
    }
  }, 2500);
  return true;
}

function unlockRatingScore(score) {
  delete state.ratingLocks[score];
  setRatingButtonLocked(score, false);
}

function stopLegendFilter(announce = false) {
  if (state.legendFilter && state.legendFilter.timerId) {
    clearInterval(state.legendFilter.timerId);
  }
  state.legendFilter = null;
  renderLegend();
  renderMap();
  drawGuidance();
  if (announce) {
    showStatus(t('filterEnded'));
  }
}

async function startLegendFilter(score) {
  if (![1, 2, 3, 4, 5, 6].includes(score)) return;

  state.companyDangerView = false;
  layers.dangerView.clearLayers();

  if (state.legendFilter && state.legendFilter.timerId) {
    clearInterval(state.legendFilter.timerId);
  }

  const data = await api(appEndpoint(`/legend-filter?score=${score}`));
  state.legendFilter = {
    score,
    remaining: 10,
    data,
    timerId: null
  };

  showStatus(`${t('filterActive')}: ${score === 6 ? t('tickerScores.6') : t(`scores.${score}`)}`);
  renderLegend();
  renderMap();
  focusLegendFilterAroundUser(data);

  state.legendFilter.timerId = setInterval(() => {
    if (!state.legendFilter || state.legendFilter.score !== score) return;
    state.legendFilter.remaining -= 1;
    if (state.legendFilter.remaining <= 0) {
      stopLegendFilter(true);
      return;
    }
    renderLegend();
  }, 1000);
}

function renderFunButtons() {
  funButtons.innerHTML = '';
  funTags.forEach((tag) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'fun-button';
    button.dataset.tag = tag;
    button.innerHTML = `
      <span class="fun-button-icon">${funIcons[tag]}</span>
      <span class="fun-button-text">${t(`funLabels.${tag}`)}</span>
    `;
    button.addEventListener('click', () => submitFun(tag));
    funButtons.appendChild(button);
  });
}

function renderCompanyTicker() {
  if (!companyTicker) return;
  const companies = (state.mapData && state.mapData.companies) || [];
  const repeated = [...companies, ...companies];
  companyTicker.innerHTML = `
    <div class="company-ticker-track">
      ${repeated
        .map(
          (company) => `
            <span class="ticker-logo">
              <span class="ticker-mark" style="background:${safeHexColor(company.color)}">${escapeHtml(company.logoText)}</span>
              <span>${escapeHtml(company.name)}</span>
            </span>
          `
        )
        .join('')}
    </div>
  `;
}

const destinationStatus=document.getElementById('destinationStatus');
const returnDestination=document.getElementById('returnDestination');
// One destination in memory only. Never persist GPS or search history.
let lastDestination=null;
function updateDestinationShortcut() {
  const visible=lastDestination && state.locationSource!=='search' && !state.searchResults.length && !searchInput.value;
  returnDestination.classList.toggle('hidden',!visible);
  returnDestination.textContent=visible?(state.language==='en'?'↩ Back to ':'↩ Zurück zu ')+(lastDestination.shortLabel || lastDestination.label):'';
}
returnDestination.onclick=()=>{ if(lastDestination) chooseDestination(lastDestination); };
function chooseDestination(result) {
  lastDestination=result;
  if(state.legendFilter) stopLegendFilter();
  const address=result.shortLabel || result.label;
  setUserPosition(result.lat,result.lng,false,false,true,'search',address);
  document.getElementById('placeName').title=result.label;
  searchInput.blur();
  document.getElementById('placeName').focus({preventScroll:true});
  if(innerWidth<960 && document.getElementById('overview').getBoundingClientRect().top<55)
    document.getElementById('overview').scrollIntoView({block:'start'});
  map.flyTo([result.lat,result.lng],16,{duration:.7,animate:!matchMedia('(prefers-reduced-motion: reduce)').matches});
  loadAreaSummary().catch(()=>{});
}
function labelResult(button,result) {
  const primary=document.createElement('span');
  primary.textContent=result.shortLabel || result.label;
  button.append(primary);
  const secondary=LocalOrientation.destinationDetail(result);
  if (secondary) {
    const detail=document.createElement('small');
    detail.textContent=secondary;
    button.append(detail);
  }
}
function renderSearchResults() {
  const keyFor = result => `${result.lat}:${result.lng}:${result.label}`;
  const keys = new Set(state.searchResults.map(keyFor));
  [...searchResults.children].forEach(button => { if (!keys.has(button.dataset.searchKey)) button.remove(); });
  state.searchResults.forEach((result) => {
    // Bereits sichtbare Treffer bleiben beim Nachladen stabil und behalten ihren Fokus.
    if ([...searchResults.children].some(button => button.dataset.searchKey === keyFor(result))) return;
    const button = document.createElement('button');
    button.dataset.searchKey = keyFor(result);
    button.type = 'button';
    button.className = 'search-result-button';
    labelResult(button,result);
    button.addEventListener('click', () => chooseDestination(result));
    searchResults.appendChild(button);
  });
}

async function geocodePlaces(query) {
  const language = state.language === 'de' ? 'de' : 'en';
  const endpoint = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&addressdetails=1&accept-language=${language}&q=${encodeURIComponent(query)}`;

  const response = await fetch(endpoint, {
    signal: AbortSignal.timeout(10000),
    headers: {
      Accept: 'application/json'
    }
  });

  if (!response.ok) {
    throw new Error('geocode_failed');
  }

  const results = await response.json();
  if (!Array.isArray(results)) return [];

  return results.map((entry, index) => ({
    id: `geo-${index}-${entry.place_id || entry.osm_id || Date.now()}`,
    label: entry.display_name,
    shortLabel: LocalOrientation.destinationLabel(entry),
    lat: Number(entry.lat),
    lng: Number(entry.lon)
  })).filter((entry) => Number.isFinite(entry.lat) && Number.isFinite(entry.lng));
}

function renderAreaSummary() {
  if (!state.areaData) {
    areaSummary.innerHTML = '';
    return;
  }

  const excellent = state.areaData.nearestExcellent
    ? `${Math.round(distanceMeters(state.userPos.lat, state.userPos.lng, state.areaData.nearestExcellent.lat, state.areaData.nearestExcellent.lng))} m`
    : t('noData');
  const police = state.areaData.nearestPolice
    ? escapeHtml(state.areaData.nearestPolice.name)
    : t('noData');
  const hospital = state.areaData.nearestHospital
    ? escapeHtml(state.areaData.nearestHospital.name)
    : t('noData');

  areaSummary.innerHTML = `
    <div class="summary-box"><strong>${t('nearestExcellent')}</strong><br>${excellent}</div>
    <div class="summary-box"><strong>${t('nearestPolice')}</strong><br>${police}</div>
    <div class="summary-box"><strong>${t('nearestHospital')}</strong><br>${hospital}</div>
    <div class="summary-box"><button id="loadHelpPlaces" class="ghost-button" type="button">${t('findHelpPlaces')}</button><p class="help-privacy">${t('helpPlacesPrivacy')}</p></div>
  `;
  document.getElementById('loadHelpPlaces').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    await enrichNearestEmergencyPlaces();
    button.disabled = false;
  });
}

function guidanceTargetData(target = state.guidanceTarget) {
  if (!state.areaData) return null;
  if (target === 'excellent') return state.areaData.nearestExcellent || null;
  if (target === 'police') return state.areaData.nearestPolice || null;
  if (target === 'hospital') return state.areaData.nearestHospital || null;
  return null;
}

function guidanceTargetLabel(target = state.guidanceTarget) {
  if (target === 'excellent') return t('guidanceBeautiful');
  if (target === 'police') return t('policeEmergency');
  if (target === 'hospital') return t('hospitalEmergency');
  return t('guidanceSearch');
}

function guidanceTargetAddress(target) {
  if (!target) return '';
  return target.address || target.name || target.label || formatCoords(target.lat, target.lng);
}

function guidanceTargetColor(target = state.guidanceTarget) {
  if (target === 'police') return '#93c5fd';
  if (target === 'hospital') return '#fda4af';
  return '#ffffff';
}

function guidanceTargetSymbol(target = state.guidanceTarget) {
  if (target === 'police') return '🛡';
  if (target === 'hospital') return '✚';
  return '→';
}

function renderGuidanceSearch() {
  if (!guidanceSearchToggle || !guidanceSearchMenu || !guidanceSearchResult) return;

  guidanceSearchToggle.classList.toggle('is-active', Boolean(state.guidanceTarget));
  guidanceSearchToggle.setAttribute('aria-expanded', guidanceSearchMenu.classList.contains('hidden') ? 'false' : 'true');

  guidanceSearchMenu.querySelectorAll('[data-guidance-target]').forEach((button) => {
    button.classList.toggle('is-active', button.dataset.guidanceTarget === state.guidanceTarget);
  });

  if (!state.guidanceTarget) {
    guidanceSearchResult.classList.add('hidden');
    guidanceSearchResult.innerHTML = '';
    return;
  }

  const target = guidanceTargetData();
  if (!target || !state.userPos) {
    guidanceSearchResult.classList.remove('hidden');
    guidanceSearchResult.innerHTML = `<strong>${guidanceTargetLabel()}</strong><span>${t('guidanceNoTarget')}</span>`;
    return;
  }

  const distance = formatDistance(distanceMeters(state.userPos.lat, state.userPos.lng, target.lat, target.lng));
  guidanceSearchResult.classList.remove('hidden');
  guidanceSearchResult.innerHTML = `
    <strong>${guidanceTargetLabel()}</strong>
    <span>${guidanceTargetAddress(target)}</span>
    <small>${t('guidanceFromLocation')} · ${distance}</small>
  `;
}

async function selectGuidanceTarget(target) {
  state.guidanceTarget = state.guidanceTarget === target ? '' : target;
  guidanceSearchMenu.classList.add('hidden');

  if (state.guidanceTarget) {
    await ensureUserPosition();
  }

  renderGuidanceSearch();
  drawGuidance();
}

function clearGuidanceSearch() {
  state.guidanceTarget = '';
  if (guidanceSearchMenu) guidanceSearchMenu.classList.add('hidden');
  renderGuidanceSearch();
  drawGuidance();
}

function emergencyPlaceAddress(tags) {
  const street = tags['addr:street'];
  const houseNumber = tags['addr:housenumber'];
  const postcode = tags['addr:postcode'];
  const city = tags['addr:city'];
  const streetLine = [street, houseNumber].filter(Boolean).join(' ');
  const cityLine = [postcode, city].filter(Boolean).join(' ');
  return [streetLine, cityLine].filter(Boolean).join(', ');
}

function normalizeEmergencyElement(element, center) {
  const tags = element.tags || {};
  const kind = tags.amenity;
  const lat = Number(element.lat || (element.center && element.center.lat));
  const lng = Number(element.lon || (element.center && element.center.lon));
  if (!['police', 'hospital'].includes(kind) || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const fallbackName = kind === 'police' ? t('police') : t('hospital');
  const name = tags.name || tags.operator || fallbackName;
  const address = emergencyPlaceAddress(tags) || name;
  return {
    id: `osm-${kind}-${element.type}-${element.id}`,
    kind,
    name,
    address,
    lat,
    lng,
    distance: distanceMeters(center.lat, center.lng, lat, lng)
  };
}

function uniqueEmergencyPlaces(places) {
  const seen = new Set();
  return places.filter((place) => {
    const key = `${place.kind}:${place.name}:${place.lat.toFixed(5)}:${place.lng.toFixed(5)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function fetchNearestEmergencyPlaces(center) {
  const query = `
    [out:json][timeout:8];
    (
      nwr["amenity"~"^(police|hospital)$"](around:20000,${center.lat.toFixed(3)},${center.lng.toFixed(3)});
    );
    out center tags;
  `;
  const response = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    body: `data=${encodeURIComponent(query)}`
  });
  if (!response.ok) throw new Error('overpass_failed');

  const payload = await response.json();
  const places = uniqueEmergencyPlaces(
    (payload.elements || [])
      .map((element) => normalizeEmergencyElement(element, center))
      .filter(Boolean)
  ).sort((a, b) => a.distance - b.distance);

  return {
    nearestPolice: places.find((place) => place.kind === 'police') || null,
    nearestHospital: places.find((place) => place.kind === 'hospital') || null
  };
}

async function enrichNearestEmergencyPlaces() {
  if (!state.userPos || !state.areaData) return;
  const selected = { ...state.userPos };
  try {
    const nearest = await fetchNearestEmergencyPlaces(selected);
    if (selected.lat !== state.userPos.lat || selected.lng !== state.userPos.lng || !state.areaData) return;
    if (nearest.nearestPolice) state.areaData.nearestPolice = nearest.nearestPolice;
    if (nearest.nearestHospital) state.areaData.nearestHospital = nearest.nearestHospital;
    renderAreaSummary();
    renderGuidanceSearch();
    drawGuidance();
  } catch (error) {
    debugLog(`OSM-Notfallorte nicht geladen: ${error.message || error}`);
    showStatus(t('areaUnavailable'));
  }
}

function renderCompanyAlertList() {
  const alerts = [...state.companyAlerts]
    .filter((alert) => new Date(alert.createdAt).getTime() >= Date.now() - 24 * 60 * 60 * 1000)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  if (!alerts.length) {
    return `<div class="member-row team-locations-empty">${t('noCompanyAlerts')}</div>`;
  }

  const tickerAlerts = [...alerts, ...alerts];
  return `
    <div class="company-feed-marquee">
      ${tickerAlerts
        .map(
          (alert) => `
            <div class="company-feed-row">
              <strong>${escapeHtml((alert.reporter && alert.reporter.companyName) || (alert.companyLogo && alert.companyLogo.name) || (state.user && state.user.companyName) || '')}</strong>
              <span>6 · ${t(`alertTypes.${alert.alertType}`) || t('alertTypes.general')} · ${formatDate(alert.createdAt)}</span>
              ${alert.note ? `<small>${escapeHtml(alert.note)}</small>` : ''}
            </div>
          `
        )
        .join('')}
    </div>
  `;
}

function csvCell(value) {
  const raw = String(value == null ? '' : value);
  const text = /^[=+\-@]/.test(raw.trimStart()) ? `'${raw}` : raw;
  return /[",\n\r;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadCompanyCsv() {
  const rows = [
    ['createdAt', 'category', 'reporterName', 'companyName', 'lat', 'lng', 'note'],
    ...state.companyAlerts.map((alert) => [
      alert.createdAt,
      t(`alertTypes.${alert.alertType}`) || alert.alertType || 'general',
      (alert.reporter && alert.reporter.name) || '',
      (alert.reporter && alert.reporter.companyName) || (state.user && state.user.companyName) || '',
      alert.lat,
      alert.lng,
      alert.note || ''
    ])
  ];
  const csv = rows.map((row) => row.map(csvCell).join(';')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `sicherodernicht-firmenmeldungen-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function renderAuthPanel() {
  applyUserMode();
  updateLocationDisclosure();
  registeredPanel.classList.toggle('hidden', !(state.user && state.user.role === 'company'));
  logoutButton.classList.add('hidden');
  updateDangerButtonState();
  if (!state.user) {
    authPanel.innerHTML = '';
    companyPanel.classList.add('hidden');
    companyPanel.innerHTML = '';
    return;
  }

  authPanel.innerHTML = '';

  if (state.user.role === 'company') {
    const currentAlerts = currentDangerAlerts();
    const visibleMembers = state.companyMembers.filter((member) => member.location).length;
    const totalMembers = state.companyMembers.length;
    companyPanel.classList.remove('hidden');
    companyPanel.innerHTML = `
      <div class="company-mode-header">
        <strong>${t('companyModeTitle')}</strong>
      </div>

      <section class="company-overview-card company-status-card">
        <div class="panel-head">
          <strong>${t('companyOverview')}</strong>
          <span class="company-live-pill">${currentAlerts.length} / 24h</span>
        </div>
        <div class="company-metrics">
          <div><strong>${currentAlerts.length}</strong><span>${t('activeAlerts24')}</span></div>
          <div><strong>${visibleMembers}/${totalMembers}</strong><span>${t('visibleTeam')}</span></div>
          <div><strong>${state.shareCompanyLocation ? 'ON' : 'OFF'}</strong><span>${t('ownLocationStatus')}</span></div>
        </div>
        <div class="company-action-row">
          <button id="panelShowAlertsBtn" class="primary-button" type="button">${t('showNextAlert')}</button>
          <button id="shareLocationToggle" class="share-location-toggle ${state.shareCompanyLocation ? 'is-on' : 'is-off'}" type="button">
            ${t('shareMyLocation')}
          </button>
        </div>
      </section>

      <section class="company-operational-card company-danger-card">
        <div class="panel-head"><strong>${t('companyQuickActions')}</strong></div>
        <div class="login-grid">
          <input id="alertNote" class="alert-note-input" placeholder="${t('alertPlaceholder')}" maxlength="220" />
          <small>${t('alertHint')}</small>
        </div>
        <button id="panelDangerBtn" class="company-primary-alert" type="button">
          <span>6</span>
          <strong>${t('companyGeneralDanger')}</strong>
        </button>
        <div class="company-category-title">${t('companyCategories')}</div>
        <div class="company-alert-grid">
          ${companyAlertTypes
            .map((type) => `<button type="button" class="company-type-btn company-alert-${type}" data-type="${type}">${t(`alertTypes.${type}`)}</button>`)
            .join('')}
        </div>
        <p class="company-emergency-notice">${t('companyEmergencyNotice')}</p>
      </section>

      <section class="company-operational-card company-rating-card">
        <div class="panel-head"><strong>${t('companyPublicRatings')}</strong></div>
        <div class="company-rating-grid">
          ${[5, 4, 3, 2, 1]
            .map((score) => `<button type="button" class="score-button score-${score}" data-company-score="${score}" aria-label="${t(`scores.${score}`)}">${score}</button>`)
            .join('')}
        </div>
      </section>

      <section class="company-operational-card">
        <div class="team-location-header">
          <strong>${t('memberLocations')}</strong>
        </div>
        <div id="memberList" class="company-member-list"></div>
      </section>

      <section class="company-operational-card">
        <div class="panel-head"><strong>${t('recentCompanyAlerts')}</strong></div>
        <div class="company-feed-list">${renderCompanyAlertList()}</div>
      </section>
    `;

    const panelShowAlertsBtn = document.getElementById('panelShowAlertsBtn');
    const panelDangerBtn = document.getElementById('panelDangerBtn');
    const shareLocationToggle = document.getElementById('shareLocationToggle');
    if (panelShowAlertsBtn) panelShowAlertsBtn.addEventListener('click', showCompanyDangerView);
    if (panelDangerBtn) panelDangerBtn.addEventListener('click', () => submitAlert('general'));
    companyPanel.querySelectorAll('.company-type-btn').forEach((button) => {
      button.addEventListener('click', () => submitAlert(button.dataset.type));
    });
    companyPanel.querySelectorAll('[data-company-score]').forEach((button) => {
      button.addEventListener('click', () => submitRating(Number(button.dataset.companyScore)));
    });
    if (shareLocationToggle) shareLocationToggle.addEventListener('click', toggleCompanyLocationSharing);

    const memberList = document.getElementById('memberList');
    memberList.innerHTML = '';
    if (!state.companyMembers.length) {
      memberList.innerHTML = `<div class="member-row team-locations-empty">${t('companyNoMembers')}</div>`;
    } else {
      state.companyMembers.forEach((member) => {
        const row = document.createElement('div');
        row.className = 'member-row';
        const distance = state.userPos && member.location
          ? formatDistance(distanceMeters(state.userPos.lat, state.userPos.lng, member.location.lat, member.location.lng))
          : '';
        const updated = member.location && member.location.updatedAt ? formatDate(member.location.updatedAt) : '-';
        row.innerHTML = `
          <span class="member-main">
            <strong>${escapeHtml(member.name)}</strong>
            <small>${distance ? `${escapeHtml(distance)} · ` : ''}${t('lastSeen')} ${escapeHtml(updated)}</small>
          </span>
          ${
            member.location
              ? `<button class="ghost-button tiny member-focus-btn" data-member-id="${escapeHtml(member.id)}" type="button">${t('focusMember')}</button>`
              : '<span class="member-offline">-</span>'
          }
        `;
        memberList.appendChild(row);
      });
      memberList.querySelectorAll('.member-focus-btn').forEach((button) => {
        button.addEventListener('click', () => {
          const member = state.companyMembers.find((entry) => entry.id === button.dataset.memberId);
          if (member && member.location) {
            map.flyTo([member.location.lat, member.location.lng], Math.max(map.getZoom(), 16), { duration: 0.55 });
          }
        });
      });
    }
  } else {
    companyPanel.classList.add('hidden');
    companyPanel.innerHTML = '';
  }
}

async function api(path, options = {}) {
  try {
    return await AppRequests.requestJson(path, options);
  } catch (error) {
    if (error.code === 'request_timeout') error.message = t('requestTimeout');
    throw error;
  }
}

function setUserPosition(lat, lng, announce = true, shareLocation = true, showMarker = true, source = 'map', label = '') {
  hideLocationHelp();
  state.pendingFunPos=null;
  state.areaData=null;
  areaSummary.replaceChildren();
  if(state.legendFilter) stopLegendFilter();
  state.userPos = { lat, lng };
  state.locationSource = source;
  state.locationLabel = label;
  if(IS_PUBLIC_APP) document.getElementById('placeName').title='';
  state.searchRequestId++;
  state.searchResults=[];
  renderSearchResults();
  searchInput.value=source==='search'?label:'';
  destinationStatus.textContent='';
  updateDestinationShortcut();
  updateRatingLocation();
  renderOrientation();

  if (showMarker) {
    const positionLabel = source === 'gps'
      ? t('yourPosition')
      : source === 'search'
        ? t('ratingLocationSearch')
        : t('ratingLocationMap');
    const positionIcon = iconHtml(
      `<div class="user-location-marker" aria-label="${positionLabel}"><span class="user-location-pulse"></span><span class="user-location-dot"></span></div>`,
      'user-marker',
      [46, 46],
      [23, 23]
    );
    if (!userMarker) {
      userMarker = L.marker([lat, lng], {
        icon: positionIcon
      }).addTo(layers.people);
    } else {
      userMarker.setLatLng([lat, lng]).setIcon(positionIcon);
    }
  }

  if (announce) {
    showStatus(formatCoords(lat, lng));
  }
  drawGuidance();
  const mayShareCompanyLocation = source === 'gps' && state.user && state.user.role === 'company' && state.shareCompanyLocation;
  if (shareLocation && state.token && mayShareCompanyLocation) {
    api('/api/location', {
      method: 'POST',
      body: JSON.stringify({ token: state.token, lat, lng, share: true })
    })
      .then(() => {
        if (state.user && state.user.role === 'company') {
          loadProfile().catch(() => {});
        }
      })
      .catch(() => {});
  }

  if (state.followUser) {
    map.setView([lat, lng], Math.max(map.getZoom(), 16), { animate: true });
  }
  renderCompanyDangerViewLayer();
}

function centerOnUser(lat, lng) {
  state.followUser = true;
  const animate=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  map.setView([lat, lng], Math.max(map.getZoom(), 16), { animate });
  refreshMapSize();
  if (mapPanel && !IS_PUBLIC_APP) mapPanel.scrollIntoView({ behavior: animate?'smooth':'auto', block: 'start' });
}

function initialsForName(name) {
  return String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || '?';
}

function drawGuidance() {
  layers.arrows.clearLayers();
  layers.emergency.clearLayers();

  if (!state.userPos || !state.areaData) return;

  const selectedTarget = guidanceTargetData();
  if (selectedTarget) {
    drawArrowRoute(
      state.userPos,
      selectedTarget,
      guidanceTargetColor(),
      guidanceTargetSymbol()
    );
  }

  if (state.emergencyMode) {
    if (state.areaData.nearestPolice) {
      drawArrowRoute(state.userPos, state.areaData.nearestPolice, '#93c5fd', '🛡');
    }
    if (state.areaData.nearestHospital) {
      drawArrowRoute(state.userPos, state.areaData.nearestHospital, '#fda4af', '✚');
    }
  }
}

function drawArrowRoute(start, end, color, symbol) {
  L.polyline(
    [
      [start.lat, start.lng],
      [end.lat, end.lng]
    ],
    {
      color,
      weight: 3,
      opacity: 0.36,
      dashArray: '10 12'
    }
  ).addTo(state.emergencyMode && symbol !== '→' ? layers.emergency : layers.arrows);

  const rotation = bearingDeg(start, end);
  const point = pointBetween(start, end, 0.54);
  L.marker([point.lat, point.lng], {
    icon: iconHtml(
      `<div class="arrow-badge" style="transform: rotate(${rotation}deg); border-color:${color}; color:${color}">${symbol}</div>`,
      'arrow-marker',
      [34, 34],
      [17, 17]
    )
  }).addTo(state.emergencyMode && symbol !== '→' ? layers.emergency : layers.arrows);
}

const weatherLayer = L.layerGroup().addTo(map);
let weatherSnapshot, weatherPending=false, weatherKey='', weatherTimer;
async function loadWeather() {
  if (!IS_PUBLIC_APP || weatherPending || document.hidden || !navigator.onLine) return;
  weatherPending=true;
  try {
    weatherSnapshot=await api(appEndpoint('/weather'),{cache:'no-store',timeoutMs:49000});
  } catch {
    weatherSnapshot=weatherSnapshot ? {...weatherSnapshot,status:'stale'} : {status:'unavailable'};
  } finally {
    weatherPending=false;
    renderWeather();
  }
}
function renderWeather(reports=LocalOrientation.activeWarnings(warningFeed,Date.now()) || []) {
  if (!IS_PUBLIC_APP) return;
  const en=state.language==='en', now=Date.now();
  const panel=document.getElementById('weatherItems');
  const info=document.getElementById('weatherStatus');
  const demo=document.getElementById('sourceDemo');
  const center=state.userPos || map.getCenter();
  const data=weatherSnapshot;
  const available=navigator.onLine && data?.timestamp && now-data.timestamp<600000;
  const current=available ? data.alerts.filter(a=>a.end>now && WeatherAreas.covers(a,center)) : [];
  const priority=['Extreme','Severe','Moderate','Minor'];
  current.sort((a,b)=>Number(a.start>now)-Number(b.start>now)||priority.indexOf(a.severity)-priority.indexOf(b.severity));
  clearTimeout(weatherTimer);
  if (available) {
    const next=Math.min(data.timestamp+600000,...current.map(a=>a.start>now?a.start:a.end));
    weatherTimer=setTimeout(()=>renderWeather(),Math.max(1,next-now));
  }
  const point=state.userPos?(en?'Selected place':'Gewählter Ort'):(en?'Map centre':'Kartenmitte');
  const time=available ? new Date(data.timestamp).toLocaleTimeString(en?'en-GB':'de-DE',{hour:'2-digit',minute:'2-digit'}) : '';
  const stale=data?.status==='stale';
  const caption=!available ? (!data && navigator.onLine ? (en?'Loading weather…':'Wetterdaten werden geladen …') :
    (en?'Weather data unavailable':'Wetterdaten nicht verfügbar')) :
    (stale?(en?'Update failed · ':'Abruf fehlgeschlagen · '):'')+point+' · '+time+' · '+
    (current.length ? current.length+(en?' weather alert(s)':current.length===1?' Wetterwarnung':' Wetterwarnungen') :
      (en?'No matching weather alert':'Keine passende Wetterwarnung'));
  const linked=current.map(a=>!stale && reports.some(r=>WeatherAreas.matches(a,r)));
  const key=JSON.stringify([en,caption,current.map(a=>[a.id,a.start>now]),linked,previewPoint?.count,!!previewPoint,available?data.timestamp:null]);
  if (key===weatherKey) return;
  weatherKey=key;
  const opened=new Set([...panel.querySelectorAll('details[open]')].map(e=>e.dataset.id));
  weatherLayer.clearLayers();
  panel.replaceChildren();
  const link=document.createElement('a');
  link.href='https://www.dwd.de/DE/wetter/warnungen_gemeinden/warnWetter_node.html';
  link.target='_blank';
  link.rel='noopener noreferrer';
  link.textContent='© DWD ↗';
  info.replaceChildren(link,' · '+caption);
  info.classList.toggle('weather-issue',!!stale || !available);
  current.forEach((a,i)=>{
    const details=document.createElement('details');
    details.dataset.id=a.id;
    details.open=opened.has(a.id);
    const future=a.start>now;
    const color=future?'#655493':({Extreme:'#86125e',Severe:'#ae2443',Moderate:'#a9470a'}[a.severity] || '#875c09');
    details.style.setProperty('--tone',color);
    const summary=document.createElement('summary');
    summary.textContent=(future?(en?'Upcoming · ':'Ab später · '):'')+a.title+
      (linked[i]?(en?' · Community report nearby':' · Auch Community-Hinweis im Gebiet'):'');
    details.append(summary);
    const lines=[formatDate(a.start)+' – '+formatDate(a.end),a.description,a.instruction];
    if (linked[i]) lines.push(en?'Community weather report in the same area and time window.':'Auch ein geprüfter Unwetterhinweis im selben Gebiet und Zeitraum. Kein Nachweis desselben Ereignisses.');
    lines.push('Deutscher Wetterdienst · '+(a.license||'DWD'));
    for (const text of lines.filter(Boolean)) {
      const p=document.createElement('p');
      p.textContent=text;
      details.append(p);
    }
    panel.append(details);
    if (!future) L.geoJSON({type:'MultiPolygon',coordinates:a.polygons},{
      interactive:false,style:{color,weight:1.5,dashArray:'6 5',fillOpacity:.07/current.length}
    }).addTo(weatherLayer);
  });
  demo.classList.toggle('hidden',!previewPoint);
  if (previewPoint) {
    const examples=WeatherAreas.simulation(previewPoint,now);
    const sample={...previewPoint,createdAt:new Date(now).toISOString()};
    const picker=document.createElement('select');
    picker.setAttribute('aria-label',en?'Simulated event':'Simuliertes Ereignis');
    const categories=['outage','emergency','flood','accident'];
    const labels=en?['Power outage','Major incident','Flood','Accident']:['Stromausfall','Großereignis','Hochwasser','Unfall'];
    categories.forEach((value,i)=>picker.add(new Option(labels[i],value)));
    picker.value=demo.querySelector('select')?.value || 'outage';
    const result=document.createElement('span');
    result.setAttribute('role','status');
    picker.onchange=()=>{
      const match=examples.find(a=>WeatherAreas.matches(a,{...sample,category:picker.value}));
      result.textContent=match?(en?'Matches: ':'Treffer: ')+match.source:(en?'No match':'Keine Übereinstimmung');
    };
    demo.replaceChildren(en?'Simulation only · ':'Nur Simulation · ',picker,' ',result);
    picker.onchange();
  } else {
    demo.replaceChildren();
  }
}

const warningLayer = L.layerGroup().addTo(map);
let ownBeacons = [];
function addBeacon(point, label, pending = false) {
  const svg = '<svg aria-hidden="true" viewBox="0 0 32 32"><path fill="#fff" d="M7 23l2-12a7 7 0 0114 0l2 12z"/><path fill="#2261c4" d="M10 21l2-10a4 4 0 018 0l2 10z"/><path stroke="white" stroke-width="3" stroke-linecap="round" d="M6 24h20m-11-8 1-5"/></svg>';
  L.marker([point.lat,point.lng], {title:label,zIndexOffset:1600,
    icon:iconHtml(svg, pending?'blue-beacon pending':'blue-beacon',[40,40],[20,20])
  }).addTo(warningLayer).bindPopup(escapeHtml(label));
}
const historyLayer = L.layerGroup().addTo(map);
const historyPanel = document.getElementById('incidentHistory');
let historySignature = '';
function renderHistory() {
  if (!historyPanel) return;
  const rows = document.getElementById('historyRows');
  const en = state.language === 'en';
  const history = navigator.onLine && LocalOrientation.activeWarnings(warningFeed,Date.now()) && warningFeed?.history;
  const range=document.getElementById('historyRange');
  range.setAttribute('aria-label',en?'History period':'Zeitraum im Verlauf');
  for(const opt of range.options) {
    const text=opt.value+(en?' days':' Tage');
    if(opt.textContent!==text) opt.textContent=text;
  }
  const visible = history ? LocalOrientation.historyInRange(history,range.value,p=>map.getBounds().contains([p.lat,p.lng])) : [];
  const total=visible.reduce((sum,p)=>sum+p.count,0);
  document.getElementById('historyCount').textContent=history ?
    total+(en?(total===1?' event':' events'):(total===1?' Ereignis':' Ereignisse'))+' · '+range.selectedOptions[0].textContent : (en?'Unavailable':'Nicht abrufbar');
  const signature = JSON.stringify([historyPanel.open,en,!!history,visible,range.value]);
  if (signature === historySignature) return;
  historySignature = signature;
  historyLayer.clearLayers();
  rows.replaceChildren();
  if (!historyPanel.open) return;
  if (!history) { rows.textContent = en?'History unavailable':'Verlauf nicht verfügbar'; return; }
  if (!visible.length) {
    rows.textContent = en?'No past reports here. Zoom out for a wider area.':'Hier liegen keine früheren Meldungen vor. Für mehr Umgebung herauszoomen.';
    return;
  }
  const areas = new Map();
  for (const p of visible) {
    const key = p.lat+':'+p.lng;
    if (!areas.has(key)) areas.set(key,{...p,number:areas.size+1});
    const area = areas.get(key);
    area.ageWeeks = Math.min(area.ageWeeks,p.ageWeeks);
    const month = new Date(p.month+'-01T12:00Z').toLocaleDateString(en?'en':'de',{month:'long',year:'numeric',timeZone:'UTC'});
    const label = month+' · '+p.count+' × '+incidentTitle(p.category);
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label+' · '+(en?'Area ':'Bereich ')+area.number+' ↗';
    button.onclick = () => {
      map.setView([p.lat,p.lng],15,{animate:false});
      mapPanel.scrollIntoView({block:'center'});
      L.popup().setLatLng([p.lat,p.lng]).setContent(escapeHtml(t('historyTitle'))+'<br>'+escapeHtml(label)).openOn(map);
    };
    rows.append(button);
  }
  for (const area of areas.values()) {
    const fade = AppInk.freshness(Date.now()-area.ageWeeks*7*86400000);
    L.circle([area.lat,area.lng], {renderer:inkRenderer,className:'history-area',radius:395,color:'#7452a5',weight:1,dashArray:'4 5',opacity:.5*fade,fillOpacity:.18*fade,interactive:false}).addTo(historyLayer);
    L.marker([area.lat,area.lng],{interactive:false,keyboard:false,icon:iconHtml('<span>'+area.number+'</span>','history-number',[26,26],[13,13])}).addTo(historyLayer);
  }
}
historyPanel?.addEventListener('toggle', renderHistory);
document.getElementById('historyRange')?.addEventListener('change',renderHistory);
const moodLayer = L.layerGroup().addTo(map);
let warningFeed = null;
let previewPoint = null;
let warningPending = false;
let warningExpiry;
let gpsUncertainty = 0;

function incidentTitle(category) {
  return t(({other:'otherIncident',emergency:'majorIncident'})[category] || category);
}
function renderOrientation() {
  if (!IS_PUBLIC_APP) return;
  renderHistory();
  const en = state.language === 'en';
  const pos = state.userPos;
  const placeName=document.getElementById('placeName');
  placeName.textContent=state.locationLabel || (pos ? (state.locationSource==='gps'?t('locateMe'):(en?'Selected point':'Kartenpunkt')):(en?'Map centre':'Kartenmitte'));
  const uncertainty = state.locationSource === 'gps' ? gpsUncertainty : 0;
  const distance = p => distanceMeters(pos.lat, pos.lng, p.lat, p.lng);
  const mood = document.getElementById('areaMood');
  const summary = document.getElementById('warningSummary');
  const status = document.getElementById('warningStatus');
  const preview = document.getElementById('previewWarning');
  moodLayer.clearLayers();
  mood.classList.toggle('hidden', !pos);
  if (pos) {
    const available = !state.mapUnavailable && !state.legendFilter && navigator.onLine;
    const {local, poorer} = LocalOrientation.impressions(available ? state.mapData?.cells || [] : [], distance);
    const reliable = local && uncertainty <= Math.min(175,local.radius);
    const color = reliable ? AppInk.color(6 - local.averageScore) : '#758597';
    L.circle(reliable ? [local.lat,local.lng] : [pos.lat,pos.lng], {radius:reliable ? local.radius : 175, color, weight:1.5,
      dashArray:'4 6', fillOpacity:reliable ? .09 * AppInk.freshness(local.lastReportAt) : .035, interactive:false}).addTo(moodLayer);
    mood.style.setProperty('--mood-tone',color);
    let text = reliable ? (en ? 'Local impression ' : 'Eindruck vor Ort ') +
      LocalOrientation.stars(local.averageScore).toLocaleString(en?'en':'de',{maximumFractionDigits:1}) + ' ★ · ' + local.count + (en?' ratings':' Bewertungen')
      : (en?'No reliable local rating':'Keine belastbare Bewertung vor Ort');
    if (uncertainty > 175) text = en ? 'Location is approximate' : 'Standort nur ungefähr bekannt';
    if (poorer && uncertainty < Math.min(175, poorer.distance - poorer.radius)) {
      text += ' · ' + (en?'Low ratings to the ':'Schwach bewertet im ') +
        LocalOrientation.direction(bearingDeg(pos,poorer),en) + ' (~' + Math.round(poorer.distance/10)*10 + ' m)';
    }
    if (!available) text = en ? 'Local overview unavailable' : 'Umgebungsübersicht derzeit nicht verfügbar';
    else if (!state.mapData) text=en?'Loading ratings…':'Bewertungen werden geladen …';
    const own = state.privatePendingRatings.find(p => distance(p) < 10);
    if (own && !local && !state.legendFilter) {
      const tone = own.score < 3 ? '↗ positiv' : own.score > 3 ? '↘ negativ' : '→ neutral';
      mood.textContent = en ? 'Only you · Your impression '+tone.replace(/(positiv|negativ)$/,'$1e')+' · No group trend yet'
        : 'Nur du · Dein Eindruck '+tone+' · Noch kein gemeinsamer Trend';
    } else mood.textContent = (state.demoMode ? 'Demo · ' : '') + text + (reliable?(en?' · Subjective, no forecast':' · Subjektiv, keine Prognose'):'');
  }
  const active = navigator.onLine && LocalOrientation.activeWarnings(warningFeed, Date.now());
  clearTimeout(warningExpiry);
  if (active) {
    const deadline = Math.min(Date.parse(warningFeed.issuedAt)+120001,...active.map(p=>Date.parse(p.expiresAt)));
    warningExpiry = setTimeout(renderOrientation,Math.max(1,deadline-Date.now()));
  }
  if (!state.demoMode || active?.length || !navigator.onLine) previewPoint = null;
  preview.classList.toggle('hidden', !state.demoMode || !!active?.length || !navigator.onLine);
  preview.textContent = previewPoint ? (en?'End demo':'Demo beenden') : (en?'Preview warning':'Warnung testen');
  document.getElementById('previewMore').classList.toggle('hidden',!previewPoint);
  const center=pos || map.getCenter();
  const near=p=>distanceMeters(center.lat,center.lng,p.lat,p.lng)<=2000;
  const countNear=active ? active.filter(near).length : 0;
  status.textContent = !active ? (en?'Community reports unavailable':'Community-Hinweise nicht abrufbar')
    : countNear===0 ? (en?'No community reports within 2 km':'Keine Community-Hinweise im Umkreis von 2 km')
    : countNear + (en?(countNear===1?' community report':' community reports')+' within 2 km':(countNear===1?' Community-Hinweis':' Community-Hinweise')+' im Umkreis von 2 km');
  renderWeather(active || []);
  const warnings = previewPoint ? [previewPoint] : (active || []).filter(p=>near(p)||map.getBounds().contains([p.lat,p.lng]));
  warningLayer.clearLayers();
  ownBeacons = ownBeacons.filter(p => p.expires > Date.now() &&
    !warnings.some(w => w.category==='response' && distanceMeters(w.lat,w.lng,p.lat,p.lng)<150));
  if (map.getZoom() >= 15) {
    for (const p of ownBeacons) addBeacon(p, t('response') + (en?' · Only you · Pending review':' · Nur du · Noch ungeprüft'),true);
  }
  summary.classList.toggle('hidden', !warnings.length);
  if (!warnings.length) { summary.replaceChildren(); return; }
  const wide = map.getZoom() <= 13;
  const rows = [...warnings].sort((a,b) => pos ? distance(a)-distance(b) : Date.parse(b.createdAt)-Date.parse(a.createdAt));
  const buttons = [];
  for (const p of rows) {
    const demo = p === previewPoint;
    const count = p.count || 1;
    const level = Math.min(5,count)-1;
    const label = p.preliminary ? (en?'Unverified · Possible major emergency · Approximate area · ':'Ungeprüft · Mögliche schwere Gefahrenlage · Ungefährer Bereich · ')+formatDate(p.createdAt) :
      demo ? (en?'DEMO · Fictional reports: ':'DEMO · Simulierte Meldungen: ')+count :
      incidentTitle(p.category) + ' · ' + p.source + ' · ' + count +
      (en?' confirmed report(s)':' bestätigte '+(count===1?'Meldung':'Meldungen')) +
      (en?' · Reviewed ':' · Geprüft ') + formatDate(p.reviewedAt || p.createdAt) +
      (en?' · Display until ':' · Anzeige bis ') + formatDate(p.expiresAt);
    const metres = pos && distance(p);
    const angle = !p.preliminary && pos && metres > 100+uncertainty ? bearingDeg(pos,p) : null;
    const arrow = angle === null ? '' : `<span aria-hidden="true" style="transform:rotate(${angle}deg)">↑</span>`;
    const direction = angle === null ? '' : ' · ' + LocalOrientation.direction(angle,en) + ' · ' +
      (metres < 1000 ? Math.round(metres/10)*10+' m' : (metres/1000).toLocaleString(en?'en':'de',{maximumFractionDigits:1})+' km');
    const size = (wide ? 52 : 38) + 4*level;
    if (p.category === 'response') {
      if (map.getZoom() >= 15) addBeacon(p,label);
    } else if (p.preliminary) {
      L.circle([p.lat,p.lng],{radius:500,color:'#a35a00',dashArray:'5 6',fillOpacity:.12,interactive:false})
        .addTo(warningLayer).bindPopup(escapeHtml(label));
      L.marker([p.lat,p.lng],{title:label,zIndexOffset:1900,icon:iconHtml('<b>?</b>','warning-pin preliminary',[40,40],[20,20])})
        .addTo(warningLayer).bindPopup(escapeHtml(label));
    } else L.marker([p.lat,p.lng], {zIndexOffset:2000, title:label,
      icon:iconHtml(`<b>${demo?'Demo':'!'}</b>${count>1?'<small>'+Number(count)+'</small>':''}`, 'warning-pin intensity-'+level+(demo?' mock':''), [size,size],[size/2,size/2])
    }).addTo(warningLayer).bindPopup(escapeHtml(label));
    const button = document.createElement('button');
    button.type = 'button';
    button.className = p.preliminary?'preliminary':'intensity-'+level;
    button.innerHTML = arrow + '<strong>'+escapeHtml(label+direction)+'</strong>';
    button.onclick = () => {
      map.setView([p.lat,p.lng], p.preliminary?14:Math.max(15,map.getZoom()), {animate:false});
      mapPanel.scrollIntoView({block:'center'});
    };
    buttons.push(button);
  }
  summary.classList.toggle('preliminary-only',rows.every(p=>p.preliminary));
  summary.classList.toggle('mock',!!previewPoint);
  summary.classList.toggle('wide',wide);
  const hint = document.createElement('small');
  hint.textContent = pos ? (en?'From selected point to reported location · not a route':'Vom gewählten Ort zum Meldeort · keine Wegempfehlung') :
    (en?'Select a place for direction':'Für die Richtung zuerst einen Ort wählen');
  if(rows.every(p=>p.preliminary)) hint.textContent=en?'Single reports · Not officially confirmed':'Einzelhinweise · Keine amtliche Bestätigung';
  else if (!previewPoint) hint.textContent += en?' · Size reflects report count, not severity.':' · Größe zeigt die Anzahl der Hinweise, nicht die Gefahrenstufe.';
  if (summary.innerHTML !== [...buttons,hint].map(el=>el.outerHTML).join('')) summary.replaceChildren(...buttons,hint);
}

async function refreshWarnings() {
  if (!IS_PUBLIC_APP || warningPending) return;
  warningPending = true;
  try {
    warningFeed = await api(appEndpoint('/warnings'), {cache:'no-store', timeoutMs:6000});
  } catch { warningFeed = null; }
  finally { warningPending = false; renderOrientation(); }
}

if (IS_PUBLIC_APP) {
  const dialog = document.getElementById('incidentDialog');
  map.on('moveend',renderOrientation);
  window.addEventListener('online',loadWeather);
  document.addEventListener('visibilitychange',()=>{ if (!document.hidden) void loadWeather(); });
  setInterval(loadWeather,120000);
  void loadWeather();
  const form = document.getElementById('incidentForm');
  const result = document.getElementById('incidentResult');
  const openButton = document.getElementById('incidentOpen');
  const place = document.getElementById('incidentPlace');
  const locate = document.getElementById('incidentLocate');
  const query = document.getElementById('incidentQuery');
  const matches = document.getElementById('incidentMatches');
  const find = document.getElementById('incidentFind');
  const send = form.querySelector('button[type=submit]');
  const localText = (de,en) => state.language==='en' ? en : de;
  const feedback=document.getElementById('incidentFeedback');
  const publication=document.getElementById('publicationHint');
  const categories=document.querySelector('#incidentCategories .category-choices');
  const icons={
    accident:'M3 16v-5l3-6h12l3 6v5H3Zm0-5h18M6 16v3m12-3v3M7 13v1m10-1v1',
    fire:'M12 22c-8 0-10-9-5-14l2 4c3-4 3-7 2-10 10 5 13 20 1 20Z',
    outage:'M13 2 4 14h7l-1 8 10-13h-8Z',
    weather:'M6 15a5 5 0 0 1 0-10 7 7 0 0 1 13 3 4 4 0 0 1-1 8M9 14l-2 5m7-5-3 8',
    obstruction:'M3 8h18v7H3zM6 15v5m12-5v5M5 15l4-7m1 7 4-7m1 7 4-7',
    other:'M4 12h1m6 0h1m6 0h1',
    response:'M4 20h16v-3H4zM6 17l1-7a5 5 0 0 1 10 0l1 7M12 1v2M3 5l2 2m16-2-2 2',
    emergency:'M12 3 1 21h22ZM12 10v4m0 3v.3'
  };
  for(const [category,path] of Object.entries(icons)){
    const label=document.createElement('label');
    const input=document.createElement('input');
    input.type='radio';
    input.name='category';
    input.required=true;
    input.value=category;
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
    icon.setAttribute('viewBox','0 0 24 24');
    icon.setAttribute('aria-hidden','true');
    const stroke=document.createElementNS(icon.namespaceURI,'path');
    stroke.setAttribute('d',path);
    icon.append(stroke);
    const title=document.createElement('span');
    title.dataset.i18n=({emergency:'majorIncident',other:'otherIncident'})[category] || category;
    title.textContent=incidentTitle(category);
    label.append(input,icon,title);
    categories.append(label);
  }
  let incidentPosition, mapChoice, request = 0;
  function updateIncident() {
    const category=form.elements.category.value;
    const urgent=category==='emergency';
    publication.classList.toggle('urgent',urgent);
    publication.textContent=!category?'':urgent
      ?localText('Sofort als ungeprüfter Hinweis sichtbar: ungefährer Bereich und Uhrzeit, bis zu 1 Stunde.','Immediately visible as unverified: approximate area and time, up to 1 hour.')
      :category==='response'
        ?localText('Blaulicht ab Nahansicht: zuerst nur für dich, öffentlich erst nach Prüfung.','Zoom in for a blue beacon. Only you see it until review.')
        :localText('Erst nach Prüfung sichtbar.','Visible only after review.');
    feedback.textContent=!incidentPosition?localText('Bitte Ort festlegen.','Choose a location.')
      :!category?localText('Bitte Ereignis auswählen.','Choose an incident.')
      :!form.elements.witnessed.checked?localText('Bitte eigene Beobachtung bestätigen.','Confirm that you witnessed this.'):'';
    send.disabled=!!feedback.textContent || openButton.disabled;
  }
  form.addEventListener('change',updateIncident);
  categories.addEventListener('change',()=>{form.elements.witnessed.checked=false;});
  function resetPlace(message='') {
    request++;
    incidentPosition = null;
    form.elements.witnessed.checked = false;
    updateIncident();
    find.disabled = false;
    locate.disabled = false;
    matches.replaceChildren();
    place.textContent = message;
    return request;
  }
  function choosePlace(point,label) {
    resetPlace(label);
    incidentPosition = {lat:point.lat,lng:point.lng};
    updateIncident();
  }
  async function locateIncident(automatic) {
    const id = resetPlace();
    if (automatic) {
      try {
        const permission = await navigator.permissions.query({name:'geolocation'});
        if (permission.state !== 'granted' || id !== request || !dialog.open) return;
      } catch { return; }
    }
    const failed = () => {
      if (id === request && dialog.open) resetPlace(localText('Standort nicht genau genug oder nicht verfügbar. Bitte Straße suchen.','Location unavailable or imprecise. Please search by street.'));
    };
    if (!navigator.geolocation) return failed();
    locate.disabled = true;
    place.textContent = t('locating');
    navigator.geolocation.getCurrentPosition(({coords}) => {
      if (request !== id || !dialog.open) return;
      if (!(coords.accuracy <= 175)) return failed();
      const point = {lat:coords.latitude,lng:coords.longitude};
      choosePlace(point,t('locateMe')+' · ±'+Math.ceil(coords.accuracy)+' m · '+formatCoords(point.lat,point.lng));
    },failed,{...GEOLOCATION_OPTIONS,maximumAge:15000});
  }
  function changeOrigin() {
    resetPlace();
    const mode = form.elements.origin.value;
    locate.classList.toggle('hidden',mode !== 'gps');
    document.getElementById('incidentSearch').classList.toggle('hidden',mode !== 'street');
    if (mode === 'gps') void locateIncident(true);
    if (mode === 'map' && mapChoice) choosePlace(mapChoice,mapChoice.label);
    if (mode === 'street') query.focus();
  }
  form.querySelectorAll('[name=origin]').forEach(radio=>radio.onchange=changeOrigin);
  locate.onclick = () => locateIncident(false);
  query.oninput = () => resetPlace();
  query.onkeydown = event => {
    if (event.key === 'Enter') { event.preventDefault(); find.click(); }
  };
  find.onclick = async () => {
    const term = query.value.trim();
    if (!term) { query.focus(); return; }
    const id = resetPlace(t('searching'));
    find.disabled = true;
    const seen = new Set();
    const add = entries => {
      if (id !== request || !dialog.open) return;
      for (const point of entries) {
        if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng) || seen.has(point.label)) continue;
        seen.add(point.label);
        const option = document.createElement('button');
        option.type = 'button';
        labelResult(option,point);
        option.onclick = () => {
          if (id !== request) return;
          query.value = point.shortLabel || point.label;
          choosePlace(point,query.value);
          (categories.querySelector(':checked') || categories.querySelector('input')).focus();
        };
        matches.append(option);
      }
      if (seen.size) place.textContent = localText('Bitte passenden Treffer auswählen.','Select the matching address.');
    };
    const calls = await Promise.allSettled([
      api(appEndpoint('/search?q='+encodeURIComponent(term)),{timeoutMs:3500}).then(data=>add(data.results)),
      geocodePlaces(term).then(add)
    ]);
    if (id !== request || !dialog.open) return;
    find.disabled = false;
    if (!seen.size) place.textContent = calls.some(c=>c.status==='rejected')
      ? localText('Suche eingeschränkt. Bitte erneut versuchen oder Kartenort wählen.','Search unavailable. Try again or use the map.') : t('noSearchResults');
  };
  dialog.onclose = () => { form.reset(); resetPlace(); mapChoice = null; };
  openButton.onclick = () => {
    result.textContent = '';
    if (previewPoint) {
      result.textContent = localText('Bitte zuerst die Demo beenden.','End demo first.');
      return;
    }
    mapChoice = state.userPos && state.locationSource !== 'gps' ? {...state.userPos,label:state.locationLabel || ratingLocationText.textContent+' · '+formatCoords(state.userPos.lat,state.userPos.lng)} : null;
    document.getElementById('incidentMapOption').classList.toggle('hidden',!mapChoice);
    form.reset();
    document.getElementById('incidentPrivacy').open=false;
    query.placeholder = localText('Straße, Nr., Ort','Street, no., town');
    query.setAttribute('aria-label',query.placeholder);
    dialog.showModal();
    changeOrigin();
    dialog.scrollTop = 0;
  };
  document.getElementById('incidentCancel').onclick = () => dialog.close();
  document.getElementById('incidentClose').onclick = () => dialog.close();
  dialog.oncancel=event=>{if(openButton.disabled)event.preventDefault();};
  form.onsubmit = async event => {
    event.preventDefault();
    if (!dialog.open || openButton.disabled || !incidentPosition || !form.checkValidity()) return;
    const en = state.language==='en';
    const body = JSON.stringify({...incidentPosition,category:form.elements.category.value,witnessed:form.elements.witnessed.checked});
    openButton.disabled = true;
    for (const control of form.elements) {
      if (!control.disabled) {
        control.dataset.sending='true';
        control.disabled=true;
      }
    }
    send.textContent=en?'Sending…':'Wird gesendet…';
    try {
      const response=await api(appEndpoint('/incident'),{method:'POST',body});
      if (form.elements.category.value==='response') {
        ownBeacons.push({...incidentPosition,expires:Date.now()+7200000});
        setTimeout(renderOrientation,7200001);
        map.setView([incidentPosition.lat,incidentPosition.lng],Math.max(map.getZoom(),15),{animate:false});
        renderOrientation();
      }
      dialog.close();
      void refreshWarnings();
      result.textContent = response.preliminary ? (en?'Submitted. May appear as unverified.':'Gesendet. Kann als ungeprüfter Hinweis erscheinen.') : en?'Pending review. Not published.':'Zur Prüfung gespeichert. Noch nicht veröffentlicht.';
    } catch (error) {
      feedback.textContent = error.status===429 ? (en?'Similar report or limit reached.':'Ähnlicher Hinweis liegt vor oder Limit erreicht.')
        : (en?'Receipt not confirmed. Check your connection.':'Eingang nicht bestätigt. Bitte Verbindung prüfen.');
      feedback.scrollIntoView({block:'nearest'});
    } finally {
      for (const control of form.querySelectorAll('[data-sending]')) {
        control.disabled=false;
        delete control.dataset.sending;
      }
      openButton.disabled = false;
      send.textContent=t('incidentSend');
      if(!dialog.open) openButton.focus({preventScroll:true});
    }
  };
  document.getElementById('previewMore').onclick = () => {
    if (!previewPoint) return;
    previewPoint.count = (previewPoint.count || 1)+1;
    renderOrientation();
    document.getElementById('warningSummary').scrollIntoView({block:'nearest'});
  };
  document.getElementById('previewWarning').onclick = () => {
    if (previewPoint) previewPoint = null;
    else {
      map.closePopup();
      const start = state.userPos || map.getCenter();
      const [lat,lng] = offsetLatLng(start.lat,start.lng,520,720);
      previewPoint = {lat,lng};
      map.setView([start.lat,start.lng],12,{animate:false});
    }
    renderOrientation();
    if (previewPoint) document.getElementById('warningSummary').scrollIntoView({block:'nearest'});
  };
  window.addEventListener('offline', () => { warningFeed = null; renderOrientation(); });
  window.addEventListener('online', refreshWarnings);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { renderOrientation(); void refreshWarnings(); }
  });
}

function renderMap() {
  renderOrientation();
  layers.effects.clearLayers();
  layers.alerts.clearLayers();
  layers.dangerView.clearLayers();
  layers.fun.clearLayers();
  if (state.legendFilter) {
    layers.arrows.clearLayers();
    layers.emergency.clearLayers();
  }
  state.cellCircles = [];

  const data = (state.legendFilter && state.legendFilter.data) || state.mapData;
  if (!data) {
    layers.cells.clearLayers();
    ratingMarkers.clear();
    if (mapEmptyState) mapEmptyState.classList.add('hidden');
    renderPrivatePendingRatings(null);
    return;
  }
  if (mapEmptyState) mapEmptyState.classList.toggle('hidden', state.mapUnavailable || state.privatePendingRatings.length > 0 || Boolean(data.cells && data.cells.length));
  const visibleCells = cellsForCurrentZoom(data.cells);
  const visibleKeys = new Set();
  visibleCells.forEach((cell) => {
    const key = cell.sourceCells.map(entry => entry.cellId || `${entry.lat}:${entry.lng}`).sort().join('|');
    visibleKeys.add(key);
    const signature = JSON.stringify([cell, map.getZoom(), state.language]);
    const cached = ratingMarkers.get(key);
    const displayScore = LocalOrientation.stars(cell.averageScore);
    const title = `${t('mapPopupAverage')}: ${displayScore} ${state.language === 'de' ? 'von 5 Sternen' : 'out of 5 stars'}; ${t('mapPopupReports')}: ${cell.count}`;
    if (cached?.signature === signature) return;
    const marker = cached?.marker || L.marker([cell.lat, cell.lng], {
      icon: ratingStampIcon(cell, displayScore),
      keyboard: true,
      title
    });
    if (cached) marker.setLatLng([cell.lat, cell.lng]).setIcon(ratingStampIcon(cell, displayScore));
    bindOrUpdateRatingPopup(marker, ratingReviewPopup(cell, displayScore), {
      className: 'rating-review-popup',
      maxWidth: 320,
      minWidth: 260,
      maxHeight: 220
    });
    marker.addTo(layers.cells);
    marker.options.title = title;
    if (marker.getElement()) marker.getElement().title = title;
    ratingMarkers.set(key, { marker, signature });
  });
  ratingMarkers.forEach((cached, key) => {
    if (!visibleKeys.has(key)) {
      layers.cells.removeLayer(cached.marker);
      ratingMarkers.delete(key);
    }
  });
  renderPrivatePendingRatings(data);
  state.stampedCellId = '';

  data.funReports.forEach((entry) => {
    if (!state.funMode) return;
    L.marker([entry.lat, entry.lng], {
      icon: iconHtml(
        `<div class="fun-badge"><span class="fun-symbol">${funIcons[entry.tag] || '✨'}</span><span class="fun-label">${t(`funLabels.${entry.tag}`)}${entry.count ? ` · ${entry.count}` : ''}</span></div>`,
        'fun-marker',
        [170, 52],
        [32, 40]
      )
    }).addTo(layers.fun);
  });

  if (!state.legendFilter && state.funMode && state.pendingFunPos) {
    L.marker([state.pendingFunPos.lat, state.pendingFunPos.lng], {
      icon: iconHtml(
        `<div class="fun-badge pending"><span class="fun-symbol">📍</span><span class="fun-label">${t('funSetHint')}</span></div>`,
        'fun-marker',
        [190, 56],
        [32, 42]
      )
    }).addTo(layers.fun);
  }

  if (!state.companyDangerView) data.alerts.forEach((entry) => {
    const marker = L.marker([entry.lat, entry.lng], {
      icon: iconHtml('<div class="alert-badge">6</div>', 'alert-marker', [70, 70], [35, 35])
    });
    marker.bindPopup(`
      <strong>${t(`alertTypes.${entry.alertType}`) || t('alertTypes.general')}</strong><br>
      ${formatDate(entry.createdAt)}<br>
      ${escapeHtml(entry.note || '')}
    `);
    marker.addTo(layers.alerts);
  });

  renderCompanyTicker();
  drawCompanyMembers();
  drawGuidance();
  renderCompanyDangerViewLayer();
}

function drawCompanyMembers() {
  layers.people.clearLayers();

  let drewTeamMember = false;
  if (state.user && state.user.role === 'company') {
    state.companyMembers.forEach((member) => {
      if (!member.location) return;
      drewTeamMember = true;
      const color = member.companyColor || '#2563eb';
      const currentClass = state.user && member.id === state.user.id ? ' is-current' : '';
      const label = initialsForName(member.name);
      L.marker([member.location.lat, member.location.lng], {
        icon: iconHtml(
          `<div class="team-marker${currentClass}" style="--team-color:${color}"><span>${label}</span></div>`,
          'team-user-marker',
          [54, 54],
          [27, 27]
        )
      })
        .bindPopup(`
          <strong>${escapeHtml(member.name)}</strong><br>
          ${escapeHtml(member.companyName || state.user.companyName || t('companyTools'))}<br>
          ${formatDate(member.location.updatedAt)}
        `)
        .addTo(layers.people);
    });
  }

  if (drewTeamMember) return;

  state.companyMembers.forEach((member) => {
    if (!member.location || (state.user && member.id === state.user.id)) return;
    L.marker([member.location.lat, member.location.lng], {
      icon: iconHtml(`<div class="user-badge-marker">👥</div>`, 'user-marker', [46, 46], [23, 23])
    })
      .bindPopup(`${escapeHtml(member.name)}<br>${formatDate(member.location.updatedAt)}`)
      .addTo(layers.people);
  });

  if (userMarker) {
    userMarker.addTo(layers.people);
  }
}

function clientFallbackMapData() {
  const now = new Date().toISOString();
  const samples = [
    [52.5169, 13.4010, 1.5, 8, { 1: 5, 2: 3, 3: 0, 4: 0, 5: 0 }],
    [52.5148, 13.3697, 1.9, 7, { 1: 2, 2: 5, 3: 0, 4: 0, 5: 0 }],
    [52.5218, 13.4133, 2.4, 9, { 1: 0, 2: 6, 3: 3, 4: 0, 5: 0 }],
    [52.5108, 13.4428, 3.3, 6, { 1: 0, 2: 0, 3: 4, 4: 2, 5: 0 }]
  ];
  return {
    cells: samples.map(([lat, lng, averageScore, count, scoreCounts], index) => ({
      cellId: `offline-demo-${index}`,
      lat, lng, averageScore, rawAverageScore: averageScore, count,
      independentCount: count,
      scoreCounts,
      lastReportAt: now,
      radiusMeters: 175,
      isDemo: true
    })),
    alerts: [],
    funReports: [],
    companies: [],
    emergencyPlaces: [],
    meta: { demoMode: true, fallbackMode: true, requestedView: state.currentView }
  };
}

async function loadMapData() {
  const requestId = ++state.mapRequestId;
  const view = state.currentView;
  try {
    const data = await api(appEndpoint(`/map-data?view=${view}`));
    if (requestId !== state.mapRequestId) return;
    state.mapData = data;
    state.mapUnavailable = false;
  } catch (error) {
    if (requestId !== state.mapRequestId) return;
    state.mapUnavailable = true;
    // Keine Beispielbewertungen bei Ausfall. Alte Daten nur für denselben Zeitraum behalten.
    if (state.mapData?.meta?.requestedView !== view) state.mapData = null;
  }
  document.getElementById('connectionNotice').classList.toggle('hidden', !state.mapUnavailable);
  state.demoMode = Boolean(state.mapData?.meta?.demoMode);
  if (demoNotice) demoNotice.classList.toggle('hidden', !state.demoMode);
  renderMap();
  updateCurrentAlertsButton();
}

async function loadTicker() {
  try {
    const payload = await api(appEndpoint('/ticker'));
    state.tickerItems = payload.items || [];
  } catch (error) {
    state.tickerItems = [];
  }
  renderReportTicker();
}

async function loadAreaSummary() {
  if (!state.userPos) {
    areaSummary.innerHTML = `<div class="summary-box">${t('loadingArea')}</div>`;
    return;
  }
  const selected = { ...state.userPos };
  try {
    const area = await api(appEndpoint(`/area?lat=${selected.lat}&lng=${selected.lng}`));
    if (selected.lat !== state.userPos.lat || selected.lng !== state.userPos.lng) return;
    state.areaData = area;
  } catch (error) {
    if (selected.lat !== state.userPos.lat || selected.lng !== state.userPos.lng) return;
    state.areaData = null;
    areaSummary.textContent = t('areaUnavailable');
    throw error;
  }
  renderAreaSummary();
  renderGuidanceSearch();
  drawGuidance();
}

async function loadProfile() {
  if (!state.token) {
    state.user = null;
    state.companyMembers = [];
    state.companyAlerts = [];
    renderAuthPanel();
    return;
  }
  try {
    const authHeaders = { Authorization: `Bearer ${state.token}` };
    const payload = await api('/api/me', { headers: authHeaders });
    state.user = payload.user;
    state.companyMembers = payload.companyMembers || [];
    if (state.user && state.user.role === 'company') {
      const feed = await api('/api/company-feed', { headers: authHeaders }).catch(() => null);
      state.companyAlerts = feed && feed.alerts ? feed.alerts : [];
    } else {
      state.companyAlerts = [];
    }
    loginButton.textContent = state.user.name;
    updateCurrentAlertsButton();
  } catch (error) {
    state.token = '';
    sessionStorage.removeItem('sicherodernicht-token');
    localStorage.removeItem('sicherodernicht-token');
    state.user = null;
    state.companyMembers = [];
    state.companyAlerts = [];
  }
  renderAuthPanel();
  loadTicker().catch(() => {});
  drawCompanyMembers();
}

async function submitRating(score) {
  if (state.savingRating) return;
  debugLog(`Bewertung ${score} gedrückt`);
  if (!lockRatingScore(score)) return;
  state.savingRating = true;
  ratingButtons.querySelectorAll('button').forEach(button => { button.disabled = true; button.setAttribute('aria-disabled', 'true'); });
  ratingCardElement.setAttribute('aria-busy', 'true');
  let confirmed = false;
  try {
    if (!state.userPos || (state.locationSource==='gps' && gpsUncertainty>175)) {
      const intent = ++state.searchRequestId;
      showStatus(t('locating'));
      const coords = await new Promise(resolve => {
        if (!navigator.geolocation || !window.isSecureContext) return resolve(null);
        navigator.geolocation.getCurrentPosition(p=>resolve(p.coords),()=>resolve(null),GEOLOCATION_OPTIONS);
      });
      if (intent !== state.searchRequestId || !coords || !(coords.accuracy <= 175)) {
        unlockRatingScore(score);
        showStatus(intent !== state.searchRequestId ? t('ratingNeedsPlace') : state.language==='en'
          ? 'No precise location. Search or tap the map, then rate again.'
          : 'Kein genauer Standort. Ort suchen oder auf die Karte tippen, dann erneut bewerten.');
        return;
      }
      gpsUncertainty = coords.accuracy;
      setUserPosition(coords.latitude,coords.longitude,false,false,true,'gps');
      centerOnUser(coords.latitude,coords.longitude);
    }
    const ratingPosition = { ...state.userPos };
    showStatus(t('ratingSending'));
    debugLog(`Bewertung ${score}: sende an Server`);
    const result = await api(appEndpoint('/rate'), {
      method: 'POST',
      body: JSON.stringify({ ...ratingPosition, score })
    });
    confirmed = true;
    state.stampedCellId = result.cellId || '';
    rememberPrivatePendingRating(result, score, ratingPosition);
    renderOrientation();
    debugLog(`Bewertung ${score}: gespeichert`);
    const feedback = result.reviewStatus === 'held'
      ? t('ratingUnderReview')
      : result.published
        ? t('ratingPublished')
        : t('ratingSavedPrivate').replace('3', String(result.minimumRatings || 3));
    const feedbackAnimation = showRatingSentFeedback(
      ratingButtonForScore(score),
      feedback,
      score,
      ratingPosition,
      result
    );
    renderPrivatePendingRatings(state.mapData);
    if (mapEmptyState && state.privatePendingRatings.length) mapEmptyState.classList.add('hidden');
    // Save is complete. Neither decoration nor slow background reads block input.
    void AppRequests.refreshAfterSave([loadMapData, loadAreaSummary, loadTicker]);
    void feedbackAnimation.catch(() => {});
    hasSuccessfulRating = true;
    showInstallOption();
  } catch (error) {
    if (confirmed) {
      showStatus(state.language === 'de' ? 'Bewertung gespeichert. Die Anzeige wird beim nächsten Laden aktualisiert.' : 'Rating saved. The display will update on reload.');
      return;
    }
    unlockRatingScore(score);
    const message = errorMessage(error);
    debugLog(`Bewertung ${score}: Fehler ${message}`);
    showStatus(error && error.reason && error.reason !== 'same-region-cooldown'
      ? t('ratingLimitReached')
      : error && error.retryAfterMinutes
        ? t('ratingBlocked')
        : message);
  } finally {
    state.savingRating = false;
    ratingCardElement.setAttribute('aria-busy', 'false');
    ratingButtons.querySelectorAll('button').forEach(button => {
      button.disabled = (state.ratingLocks[button.dataset.score] || 0) > Date.now();
      button.setAttribute('aria-disabled', String(button.disabled));
    });
  }
}

async function submitFun(tag) {
  const targetPos = state.pendingFunPos || state.userPos;
  if (!targetPos) {
    const position = await ensureUserPosition();
    if (!position) {
      showStatus(t('selectLocationFirst'));
      return;
    }
  }
  const finalTargetPos = state.pendingFunPos || state.userPos;
  try {
    await api(appEndpoint('/fun'), {
      method: 'POST',
      body: JSON.stringify({ lat: finalTargetPos.lat, lng: finalTargetPos.lng, tag })
    });
    state.pendingFunPos = null;
    showStatus(t('funSaved'));
    await loadMapData();
    await loadTicker();
  } catch (error) {
    showStatus(errorMessage(error));
  }
}

async function submitLogin() {
  const codeInput = document.getElementById('loginCode');
  const pinInput = document.getElementById('loginPin');
  const rememberInput = document.getElementById('rememberLogin');
  const code = codeInput ? codeInput.value.trim() : '';
  const pin = pinInput ? pinInput.value.trim() : '';
  try {
    const payload = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        code,
        pin,
        lat: state.userPos ? state.userPos.lat : null,
        lng: state.userPos ? state.userPos.lng : null
      })
    });
    state.token = payload.token;
    sessionStorage.setItem('sicherodernicht-token', state.token);
    localStorage.removeItem('sicherodernicht-token');
    if (rememberInput && rememberInput.checked && hasComfortConsent()) {
      localStorage.setItem('sicherodernicht-login-code', code);
      localStorage.removeItem('sicherodernicht-login-pin');
    } else {
      localStorage.removeItem('sicherodernicht-login-code');
      localStorage.removeItem('sicherodernicht-login-pin');
    }
    await loadProfile();
    loginPopover.classList.add('hidden');
    showStatus(`${t('loggedInAs')} ${payload.user.name}`);
    startPolling();
  } catch (error) {
    showStatus(loginFeedbackMessage(error));
  }
}

async function submitRegistration() {
  const nameInput = document.getElementById('registerName');
  const codeInput = document.getElementById('registerCode');
  const pinInput = document.getElementById('registerPin');
  const emailInput = document.getElementById('registerEmail');
  const newsletterInput = document.getElementById('registerNewsletter');
  const name = nameInput ? nameInput.value.trim() : '';
  const code = codeInput ? codeInput.value.trim().toLowerCase() : '';
  const pin = pinInput ? pinInput.value.trim() : '';
  const email = emailInput ? emailInput.value.trim() : '';
  const newsletterOptIn = Boolean(newsletterInput && newsletterInput.checked);

  try {
    const payload = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name,
        code,
        pin,
        email,
        newsletterOptIn
      })
    });
    state.token = payload.token;
    state.loginMode = 'login';
    sessionStorage.setItem('sicherodernicht-token', state.token);
    localStorage.removeItem('sicherodernicht-token');
    await loadProfile();
    loginPopover.classList.add('hidden');
    const messages = [t('registerSuccess')];
    if (payload.registration?.newsletterStatus === 'pending') {
      messages.push(t('registerSuccessPendingNewsletter'));
      if (payload.registration?.newsletterDeliveryState === 'awaiting_mail_setup') {
        messages.push(t('registerSuccessMailSetupPending'));
      }
    }
    showStatus(messages.join(' '));
    startPolling();
  } catch (error) {
    showStatus(errorMessage(error));
  }
}

async function logout() {
  if (state.token) {
    await api('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ token: state.token })
    }).catch(() => {});
  }
  state.token = '';
  sessionStorage.removeItem('sicherodernicht-token');
  localStorage.removeItem('sicherodernicht-token');
  state.user = null;
  state.companyMembers = [];
  state.companyAlerts = [];
  state.currentAlertIndex = -1;
  loginButton.textContent = 'Login';
  loginPopover.classList.add('hidden');
  renderAuthPanel();
  drawCompanyMembers();
  updateCurrentAlertsButton();
}

function logoutOnAppClose() {
  if (!state.token) return;
  if (document.visibilityState === 'hidden') return;
  const token = state.token;
  sessionStorage.removeItem('sicherodernicht-token');
  state.token = '';

  const payload = JSON.stringify({ token });
  if (navigator.sendBeacon) {
    navigator.sendBeacon('/api/auth/logout', new Blob([payload], { type: 'application/json' }));
    return;
  }

  fetch('/api/auth/logout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
    keepalive: true
  }).catch(() => {});
}

async function submitAlert(alertType) {
  debugLog(`Gefahrenmeldung ${alertType} gedrückt`);
  if (!state.token || !state.userPos) {
    if (!state.token) {
      debugLog('Gefahrenmeldung: kein Login vorhanden');
      showStatus(t('dangerRegistrationHint'));
      return;
    }
    debugLog('Gefahrenmeldung: Standort fehlt, frage Standort an');
    const position = await ensureUserPosition();
    if (!position) {
      debugLog('Gefahrenmeldung: kein Standort erhalten');
      showStatus(t('selectLocationFirst'));
      return;
    }
  }
  const alertNoteInput = document.getElementById('alertNote');
  const note = alertNoteInput ? alertNoteInput.value.trim() : '';
  await api('/api/alert', {
    method: 'POST',
    body: JSON.stringify({
      token: state.token,
      lat: state.userPos.lat,
      lng: state.userPos.lng,
      alertType,
      note
    })
  });
  debugLog(`Gefahrenmeldung ${alertType}: gesendet`);
  showStatus(`${t('alertSent')} ${t(`alertTypes.${alertType}`)}`);
  await Promise.all([loadMapData(), loadProfile(), loadTicker()]);
}

async function searchPlaces(event) {
  event.preventDefault();
  const query = searchInput.value.trim();
  if (!query) return;
  const requestId = ++state.searchRequestId;
  state.searchResults = [];
  renderSearchResults();
  destinationStatus.textContent=t('searching');

  try {
    let failed=false;
    const geocodedPromise = geocodePlaces(query).catch(() => {failed=true;return [];});
    const localPayload = await api(appEndpoint(`/search?q=${encodeURIComponent(query)}`), { timeoutMs: 3500 }).catch(() => ({ results: [] }));
    if (requestId !== state.searchRequestId) return;
    state.searchResults = localPayload.results || [];
    renderSearchResults();
    const geocoded = await geocodedPromise;
    if (requestId !== state.searchRequestId || searchInput.value.trim() !== query) return;

    const merged = [...(localPayload.results || []), ...geocoded];
    const seen = new Set();
    state.searchResults = merged.filter((entry) => {
      const key = `${entry.lat.toFixed(5)}:${entry.lng.toFixed(5)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, 8);

    renderSearchResults();

    if (state.searchResults.length===1 && !failed) return chooseDestination(state.searchResults[0]);
    const en=state.language==='en';
    destinationStatus.textContent=failed ? (state.searchResults.length ?
      (en?'Local results only. Select a place or tap the map.':'Nur lokale Treffer. Ort auswählen oder auf die Karte tippen.') :
      (en?'Address service unavailable. Tap the map or try again.':'Adressdienst nicht erreichbar. Tippe auf die Karte oder versuche es erneut.')) :
      state.searchResults.length ? (en?'Select destination':'Ziel auswählen') : t('noSearchResults');
  } catch (error) {
    if (requestId !== state.searchRequestId) return;
    state.searchResults = [];
    renderSearchResults();
    destinationStatus.textContent=t('noSearchResults');
  }
}

async function pollAlerts() {
  void refreshWarnings();
  await Promise.all([loadMapData(), state.token ? loadProfile() : Promise.resolve()]);
  const alerts = state.mapData && state.mapData.alerts ? state.mapData.alerts : [];
  const newestAlert = alerts[alerts.length - 1];
  if (newestAlert && newestAlert.id !== latestAlertId) {
    const matchingCompanyAlert = state.companyAlerts.find((entry) => entry.alertId === newestAlert.id);
    const shouldSound =
      latestAlertId &&
      state.user &&
      state.user.role === 'company' &&
      matchingCompanyAlert &&
      matchingCompanyAlert.reporter &&
      matchingCompanyAlert.reporter.role === 'company' &&
      matchingCompanyAlert.reporter.id !== state.user.id;
    latestAlertId = newestAlert.id;
    const sourceLabel = matchingCompanyAlert && matchingCompanyAlert.reporter && matchingCompanyAlert.reporter.companyName
      ? ` · ${matchingCompanyAlert.reporter.companyName}`
      : '';
    alertStrip.textContent = `${t('alertPoll')}: ${t(`alertTypes.${newestAlert.alertType}`) || t('alertTypes.general')}${sourceLabel}`;
    alertStrip.classList.remove('hidden');
    if (shouldSound) {
      playCompanyAlertSound();
    }
  } else if (!newestAlert) {
    alertStrip.classList.add('hidden');
  }
  updateCurrentAlertsButton();
}

function startPolling() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = setInterval(() => {
    if (document.hidden || navigator.onLine === false || state.polling) return;
    state.polling = true;
    pollAlerts().catch(() => {}).finally(() => { state.polling = false; });
  }, state.token ? 8000 : 15000);
}

function toggleLanguage() {
  state.language = state.language === 'de' ? 'en' : 'de';
  rememberComfortValue('sicherodernicht-language', state.language);
  updateTranslations();
  renderMap();
}

function setView(view) {
  if (state.legendFilter) {
    stopLegendFilter(false);
  }
  state.currentView = view;
  state.mapData=null;
  renderViewSwitcher();
  viewSwitcher.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  renderMap();
  loadMapData().catch(() => {});
}

function toggleEmergency() {
  if (!(state.user && state.user.role === 'company')) {
    showStatus(t('companyOnlyEmergency'));
    return;
  }

  const alertGrid = companyPanel.querySelector('.company-alert-grid');
  if (!alertGrid) return;

  registeredPanel.classList.remove('hidden');
  alertGrid.scrollIntoView({ behavior: 'smooth', block: 'center' });
  alertGrid.classList.add('focus-pulse');
  showStatus(t('companyAlertSelectHint'));

  window.setTimeout(() => {
    alertGrid.classList.remove('focus-pulse');
  }, 1800);
}

function toggleFun() {
  state.funMode = !state.funMode;
  document.body.classList.toggle('fun-mode-active', state.funMode);
  if (!state.funMode) {
    state.pendingFunPos = null;
  }
  funButtons.classList.toggle('hidden', !state.funMode);
  updateFunToggleState();
  renderMap();
}

function setLocateState(pending, message = '') {
  locateBtn.disabled = pending;
  locateBtn.classList.toggle('is-locating', pending);
  locateBtn.setAttribute('aria-busy', pending ? 'true' : 'false');
  const title = locateBtn.querySelector('.location-action-title');
  const subtitle = locateBtn.querySelector('.location-action-sub');
  if (title) title.textContent = pending ? t('locating') : t('locateMe');
  if (subtitle) subtitle.textContent = pending ? t('locationActionPending') : t('locateActionHint');
  if (locationDisclosureDetail) {
    if (message) setLocationDisclosureStatus(message, true);
    else if (pending) setLocationDisclosureStatus(t('locationRequestPending'), true);
    else updateLocationDisclosure();
  }
}

function locateMe() {
  if (locateBtn.disabled) return;
  debugLog('Mein Standort gedrückt');
  if (!navigator.geolocation) {
    debugLog('Standort: Geolocation nicht verfügbar');
    showLocationProblem(t('locateError'));
    return;
  }
  if (!window.isSecureContext && location.hostname !== 'localhost') {
    debugLog('Standort: kein sicherer Kontext');
    showLocationProblem(t('secureContext'));
    return;
  }

  const intent=++state.searchRequestId;
  hideLocationHelp();
  destinationStatus.textContent='';
  state.searchResults=[];
  renderSearchResults();
  setLocateState(true);
  showStatus(t('locating'));
  debugLog('Standort: Browser-Abfrage startet mit iOS-freundlicher Genauigkeit');
  navigator.geolocation.getCurrentPosition(
    async (position) => {
      if(intent!==state.searchRequestId) return setLocateState(false);
      hideLocationHelp();
      gpsUncertainty = position.coords.accuracy;
      setUserPosition(position.coords.latitude, position.coords.longitude, true, true, true, 'gps');
      centerOnUser(position.coords.latitude, position.coords.longitude);
      setLocateState(false);
      if(locationDisclosureDetail) locationDisclosureDetail.closest('details').open=false;
      showStatus(t('locationFound'));
      try {
        await loadAreaSummary();
      } catch (error) {
        debugLog(`Standort-Umgebung: ${errorMessage(error)}`);
      }
    },
    (error) => {
      if(intent!==state.searchRequestId) return setLocateState(false);
      const message = geolocationErrorMessage(error);
      debugLog(geolocationDebugMessage('Standort', error));
      setLocateState(false, message);
      showLocationProblem(message);
    },
    GEOLOCATION_OPTIONS
  );
}

async function autoLocateOnLoad() {
  if (!IS_PUBLIC_APP || !navigator.geolocation || !navigator.permissions?.query || !window.isSecureContext) return;
  const busy = () => state.userPos || locateBtn.disabled || searchInput.value.trim() || state.searchRequestId > 0;
  try {
    const permission = await navigator.permissions.query({name:'geolocation'});
    if (permission.state !== 'granted' || busy()) return;
    navigator.geolocation.getCurrentPosition(({coords}) => {
      if (busy() || permission.state !== 'granted') return;
      gpsUncertainty = coords.accuracy;
      setUserPosition(coords.latitude, coords.longitude, false, false, true, 'gps');
      map.setView([coords.latitude, coords.longitude], 15, {animate:false});

    }, () => {
      if (!busy()) showLocationHelp(t('locateError'));
    }, {...GEOLOCATION_OPTIONS, maximumAge:0});
  } catch { /* Browser ohne Berechtigungsabfrage: „Mein Standort“ bleibt verfügbar. */ }
}


function handleLoginButton() {
  if (state.user) {
    const panelTop = authPanel.getBoundingClientRect().top + window.scrollY - 18;
    window.scrollTo({ top: panelTop, behavior: 'smooth' });
    return;
  }

  loginPopover.classList.toggle('hidden');
  if (!loginPopover.classList.contains('hidden')) {
    renderLoginPopover();
  }
}

map.on('click', async (event) => {
  state.followUser = false;
  clearGuidanceSearch();
  setUserPosition(event.latlng.lat, event.latlng.lng, false, false, true, 'map');
  await loadAreaSummary().catch(()=>{});
});

map.getContainer().addEventListener('click', async (event) => {
  const button = event.target.closest('[data-report-cell]');
  if (!button) return;
  button.disabled = true;
  try {
    const result = await api(appEndpoint('/moderation-report'), {
      method: 'POST',
      body: JSON.stringify({ cellId: button.dataset.reportCell, reason: 'other' })
    });
    button.textContent = result.message || 'Zur Prüfung gemeldet';
    showStatus(button.textContent);
  } catch (error) {
    button.disabled = false;
    showStatus(errorMessage(error));
  }
});

map.doubleClickZoom.disable();

map.on('dblclick', (event) => {
  if (state.funMode) {
    state.pendingFunPos = {
      lat: event.latlng.lat,
      lng: event.latlng.lng
    };
    showStatus(t('funSetHint'));
    renderMap();
    return;
  }

  map.setZoomAround(event.latlng, map.getZoom() + 1);
});

map.on('zoom', () => {
  updateCircleOpacity();
});

map.on('movestart', () => {
  state.followUser = false;
});

map.on('zoomend', () => {
  renderMap();
});

map.on('moveend', () => {
  renderCompanyDangerViewLayer();
});

window.addEventListener('resize', () => {
  refreshMapSize();
});

window.addEventListener('orientationchange', refreshMapSize);
window.addEventListener('online', updateOfflineNotice);
window.addEventListener('offline', updateOfflineNotice);

window.addEventListener('pagehide', logoutOnAppClose);
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  if (hasSuccessfulRating) showInstallOption();
});
window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  if (installAppButton) installAppButton.classList.add('hidden');
});

registerServiceWorker();

languageToggle.addEventListener('click', toggleLanguage);
searchInput.addEventListener('input', () => {
  state.searchRequestId++;
  destinationStatus.textContent='';
  state.searchResults = [];
  renderSearchResults();
  updateDestinationShortcut();
});
searchInput.addEventListener('keydown',event=>{
  if(event.key==='ArrowDown' && searchResults.firstElementChild) {
    event.preventDefault();
    searchResults.firstElementChild.focus();
  }
});
searchResults.addEventListener('keydown',event=>{
  const button=event.target.closest('button');
  if(!button || !['ArrowUp','ArrowDown','Escape'].includes(event.key)) return;
  event.preventDefault();
  if(event.key==='Escape'){
    state.searchRequestId++;
    state.searchResults=[];
    renderSearchResults();
    destinationStatus.textContent='';
    searchInput.focus();
  } else if(event.key==='ArrowUp') (button.previousElementSibling || searchInput).focus();
  else button.nextElementSibling?.focus();
});
document.querySelectorAll('[data-scroll-target]').forEach((button) => {
  button.addEventListener('click', () => {
    if(button.dataset.scrollTarget==='searchForm') {
      searchInput.focus({preventScroll:true});
      searchInput.select();
      window.scrollTo({top:0,behavior:'instant'});
      return;
    }
    if (button.dataset.scrollTarget==='incidentHistory') historyPanel.open=true;
    const ratingJourney = button.dataset.scrollTarget === 'ratingCard';
    const target = ratingJourney
      ? document.getElementById('ratingLocation')
      : button.dataset.scrollTarget === 'mapSection'
        ? document.getElementById('overview')
        : document.getElementById(button.dataset.scrollTarget);
    if (target) target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    if (ratingJourney) {
      const focusTarget = ratingButtons.querySelector('button:not(:disabled)') || locateBtn;
      focusTarget?.focus({ preventScroll: true });
    }
  });
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Tab' && !consentBanner.classList.contains('hidden')) {
    const focusable = [...consentBanner.querySelectorAll('button, input:not([disabled]), a[href]')]
      .filter((element) => !element.hidden && element.offsetParent !== null);
    if (focusable.length) {
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    return;
  }

});
cookieSettingsBtn.addEventListener('click', () => showConsentBanner(true));
necessaryConsentBtn.addEventListener('click', () => saveConsent(false));
saveConsentBtn.addEventListener('click', () => saveConsent(comfortConsentInput.checked));
acceptComfortBtn.addEventListener('click', () => saveConsent(true));
locateBtn.addEventListener('click', locateMe);
installAppButton.addEventListener('click', installApp);
document.getElementById('retryConnectionBtn').addEventListener('click', async (event) => {
  event.currentTarget.disabled = true;
  void loadWeather();
  await AppRequests.refreshAfterSave([loadMapData, refreshWarnings, loadAreaSummary, loadTicker]);
  document.getElementById('retryConnectionBtn').disabled = false;
});
currentAlertsBtn.addEventListener('click', focusNextCurrentAlert);
mainDangerBtn.addEventListener('click', () => {
  if (!state.user) {
    showStatus(t('dangerRegistrationHint'));
    return;
  }
  submitAlert('general');
});
funToggle.addEventListener('click', toggleFun);
searchForm.addEventListener('submit', searchPlaces);
logoutButton.addEventListener('click', logout);
loginButton.addEventListener('click', handleLoginButton);
if (guidanceSearchToggle && guidanceSearchMenu) {
  guidanceSearchToggle.addEventListener('click', () => {
    guidanceSearchMenu.classList.toggle('hidden');
    renderGuidanceSearch();
  });
  guidanceSearchMenu.querySelectorAll('[data-guidance-target]').forEach((button) => {
    button.addEventListener('click', () => selectGuidanceTarget(button.dataset.guidanceTarget));
  });
}

async function bootstrap() {
  updateRatingLocation();
  refreshMapSize();
  showConsentBanner();
  updateOfflineNotice();
  void autoLocateOnLoad();
  void refreshWarnings();
  const bootstrapData = await api(appEndpoint('/bootstrap')).catch(() => ({
    appName: 'sicherodernicht',
    companies: [],
    emergencyPlaces: [],
    demoMode: false
  }));
  state.mapData = { companies: bootstrapData.companies, emergencyPlaces: bootstrapData.emergencyPlaces, cells: [], alerts: [], funReports: [] };
  updateTranslations();
  if (IS_PUBLIC_APP) {
    state.token = '';
    state.user = null;
    state.companyMembers = [];
    state.companyAlerts = [];
    renderAuthPanel();
  }
  await Promise.all([loadMapData(), IS_PUBLIC_APP ? Promise.resolve() : loadProfile()]);
  await loadTicker();
  renderSearchResults();
  startPolling();
  renderAreaSummary();
  refreshMapSize();
}

bootstrap().catch((error) => {
  console.error(error);
  showStatus('App konnte nicht geladen werden.');
});
