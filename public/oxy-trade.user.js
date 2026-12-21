// ==UserScript==
// @name         OXY SAVDO — trade skinlarini avto tanlash
// @namespace    https://oxyshop.uz
// @version      1.0
// @description  Admin paneldagi «Skinni so'rash» ochgan taklifga sotuvchining skinlarini qo'shadi. Taklifni yubormaydi.
// @match        https://steamcommunity.com/tradeoffer/new/*
// @grant        none
// @updateURL    https://oxyshop.uz/oxy-trade.user.js
// @downloadURL  https://oxyshop.uz/oxy-trade.user.js
// ==/UserScript==
(function () {
  'use strict';
  // skin raqamlari manzildagi #oxy=1,2,3 qismida keladi
  const found = location.hash.match(/oxy=([\d,]+)/);
  if (!found) return;
  const ids = found[1].split(',').filter(Boolean);
  let tries = 0;
  const timer = setInterval(() => {
    tries += 1;
    const added = (id) => document.querySelector(`#their_slots #item730_2_${id}`);
    if (tries === 4) {
      // sotuvchining CS2 inventarini ochamiz
      document.querySelector('#inventory_select_their_inventory')?.click();
      if (window.TradePageSelectInventory && window.UserThem) window.TradePageSelectInventory(window.UserThem, 730, '2');
    }
    if (tries > 4 && window.MoveItemToTrade) {
      // bir aylanishda bittadan — Steam oynani qayta chizishga ulgursin
      const next = ids.find((id) => !added(id) && document.getElementById(`item730_2_${id}`));
      if (next) window.MoveItemToTrade(document.getElementById(`item730_2_${next}`));
    }
    if (ids.every(added) || tries > 120) clearInterval(timer);
  }, 500);
})();
