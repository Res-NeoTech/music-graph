import { Database } from "arangojs";
import { ARANGO_DATABASE, ARANGO_PASSWORD, ARANGO_URL, ARANGO_USER } from "../env";

export const db: Database = new Database({
  url: ARANGO_URL,
  databaseName: ARANGO_DATABASE,
  auth: { 
    username: ARANGO_USER, 
    password: ARANGO_PASSWORD
  },
  // Dans Next.js, le fetch modifié par Next renvoie le corps des requêtes en
  // flux (« Transfer-Encoding: chunked »), qu'ArangoDB refuse (erreur 9).
  // Avec cette option, arangojs envoie toujours un Content-Length.
  forceContentLength: true,
});