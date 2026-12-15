// ============================================================================
// PIANO PRACTICE LAB — APPLICATION BOOTSTRAP
// ============================================================================

initKeyboardControls();
initSustainPedalControl();
initChordOctaveFx();
initReviewModalControls();
initCatalogAndLayerControls();
if (typeof initCustomSongStudio === "function") {
  initCustomSongStudio();
}
initPracticeAndTransportControls();
initRepertoireMetronome();
renderFilterPills();
populateDropdown(songDatabase);
loadSong(songDatabase[0]);
renderCatalog(songDatabase);
updateLayerToggleClasses();
initMidiChannelPicker();
initWebMIDI();
initAudioOutputRouting();
initMidiOutputRouting();
initMasterVolume();

// Initialize educational modules
initModeNavigation();
initSightReadingModule();
initEarTrainingModule();
initScalesModule();
initRhythmModule();
initBeginnerBootcamp();
initInteractiveTheoryCards();
renderCircleOfFifthsSvg();
if (window.PianoArcade && typeof window.PianoArcade.init === "function") {
  window.PianoArcade.init();
}
if (window.TuneTestLab && typeof window.TuneTestLab.init === "function") {
  window.TuneTestLab.init();
}
