# Rendering Animation and Audio

The menu, creator and arena use Babylon.js. WebGL2 loads the local rigged glTF library. The creator swaps visible equipment and palette materials. The Court of Tides uses an orthographic camera and independent skeletons for the two fighters.

A Java event selects one of nine weapon and strike combinations. At contact the HUD and chronicle reveal the server’s before and after values. A miss can leave a trail, but does not trigger a hit burst or recoil. Elemental effects never change damage.

A user gesture enables Audio V2. The Sanctuary and Arena loops share a theme. Timed steps, sweeps, impacts and misses follow the same event queue. A knockout ends the loop and plays the player’s result. Hidden tabs suspend audio.

Skip and reduced motion bypass timed effects. If the graphics context fails, portraits and HTML controls preserve the duel. If audio fails, combat continues.

[Wiki home](Home.md)
