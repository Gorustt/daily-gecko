using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (
  services = [
    (name="preview",worker=(compatibilityDate="2026-11-01",
      modules=[(name="index.js",esModule=embed "index.js")]))
  ],
  sockets = [(name="web",address="127.0.0.1:3811",http=(),service="preview")]
);
