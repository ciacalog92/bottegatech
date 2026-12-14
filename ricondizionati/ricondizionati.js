/* BottegaTech · Ricondizionati: il telefono gira quando si sceglie un colore */
(function () {
  'use strict';
  document.addEventListener('click', function (e) {
    var sw = e.target.closest && e.target.closest('.ac-swatch');
    if (!sw || sw.classList.contains('dis')) return;
    sw.classList.remove('pop'); void sw.offsetWidth; sw.classList.add('pop');
    var stage = sw.closest('.ac-card') && sw.closest('.ac-card').querySelector('.ac-stage');
    if (!stage) return;
    stage.classList.remove('spin'); void stage.offsetWidth; stage.classList.add('spin');
    setTimeout(function () { stage.classList.remove('spin'); }, 850);
  });
})();
