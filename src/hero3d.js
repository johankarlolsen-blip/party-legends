// Felles for 3D-scenene: henter en helts ferdige 3D-figur, eller lager en plakat i heltens farge til figuren er klar.
// Hentes på nytt hver gang, så nye figurer dukker opp uten at storskjermen må lastes inn på nytt
export const figureStatus = () => fetch('/figures/status.json', { cache: 'no-store' }).then(x => x.json()).catch(() => ({}))

// Gir en gruppe med føttene i origo. Figuren ser mot +Z. Plakaten står på samme sted, 2 m høy.
export async function heroModel(T, h, { loader, tex, dead = () => false } = {}) {
  const st = await figureStatus(), g = new T.Group(), col = new T.Color(h.color)
  const poster = () => {
    const t = tex.load(h.img); t.colorSpace = T.SRGBColorSpace
    const frame = new T.Mesh(new T.PlaneGeometry(1.5, 2), new T.MeshBasicMaterial({ color: col })); frame.position.y = 1.1; g.add(frame)
    const pic = new T.Mesh(new T.PlaneGeometry(1.38, 1.88), new T.MeshBasicMaterial({ map: t })); pic.position.set(0, 1.1, .005); g.add(pic)
    const back = new T.Mesh(new T.PlaneGeometry(1.5, 2), new T.MeshStandardMaterial({ color: '#15121f', roughness: .6 })); back.position.set(0, 1.1, -.005); back.rotation.y = Math.PI; g.add(back)
    g.userData.poster = true
  }
  if (st[h.id]?.state === 'done') loader.load(`/figures/${h.id}.glb?v=${st[h.id].ver || 0}`, gl => { if (!dead()) g.add(gl.scene) }, undefined, poster)
  else poster()
  return g
}
