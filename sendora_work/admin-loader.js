// Classic loader: report module import errors instead of leaving the admin page stuck.
(function(){
  var loading=document.getElementById("admin-loading");
  function showError(error){
    if(!loading)return;
    loading.textContent="The dashboard could not start: "+(error&&error.message?error.message:String(error||"Unknown loading error"));
    var link=document.createElement("a");
    link.href="/admin-login.html";
    link.textContent=" Open sign-in";
    loading.appendChild(link);
  }
  window.__sendoraAdminLoaderStarted=true;
  import("/admin.js?v=20261202-authfix3").then(function(){
    window.__sendoraAdminModuleLoaded=true;
    import("/order-cancellation.js?v=20261203-cancel1").catch(showError);
  }).catch(showError);
})();