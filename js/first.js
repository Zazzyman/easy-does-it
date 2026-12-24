/* Runs before the page is drawn, so the opening starts dark instead of flashing white first.
   The opening plays once each time the app is opened. It is left out when exercises are on hold, when another page was asked for,
   when it was turned off, and for anyone whose device asks for less movement. */
(function(){
  try{
    var seen=sessionStorage.getItem("opened"), saved=JSON.parse(localStorage.getItem("easy-does-it-v1")||"{}")||{}, root=document.documentElement;
    sessionStorage.setItem("opened","1");
    if(seen||saved.hold||saved.setup&&saved.setup.intro===false||!/^(#\/(today)?)?$/.test(location.hash)||matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    root.classList.add("opening"); setTimeout(function(){ root.classList.remove("opening","arrive"); },7000); // whatever happens, the page is never left covered
  }catch(e){}
})();
