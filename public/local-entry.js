'use strict';

// A double-click opens a file, not the web app: root-relative resources and
// the API cannot work there. Never redirect a hosted or offline HTTP version.
if (window.location.protocol === 'file:') {
  window.location.replace('http://localhost:3000/');
}
