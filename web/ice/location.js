function requestPosition(button, setStatus, found) {
  if (!navigator.geolocation) {
    setStatus('gpsError');
    return;
  }
  button.disabled = true;
  setStatus('gpsLoading');
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    button.disabled = false;
    setStatus('');
    found({ lat: coords.latitude, lng: coords.longitude });
  }, () => {
    button.disabled = false;
    setStatus('gpsError');
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
}

export { requestPosition };
