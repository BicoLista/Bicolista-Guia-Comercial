// server.js - json-server with simple token auth on port 8080
const jsonServer = require('json-server');
const server = jsonServer.create();
const path = require('path');
const router = jsonServer.router(path.join(__dirname, 'db.json'));
const middlewares = jsonServer.defaults();
const bodyParser = require('body-parser');
const crypto = require('crypto');

server.use(middlewares);
server.use(bodyParser.json({limit: '10mb'})); // allow big base64 images

function genToken(){ return crypto.randomBytes(20).toString('hex'); }

server.post('/auth/register', (req, res) => {
  const db = router.db;
  const { name, email, password } = req.body;
  if(!email || !password) return res.status(400).json({error: 'email and password required'});
  const existing = db.get('users').find({ email }).value();
  if(existing) return res.status(409).json({error: 'user exists'});
  const token = genToken();
  const user = { id: Date.now(), name, email, password, token };
  db.get('users').push(user).write();
  const resp = Object.assign({}, user); delete resp.password;
  res.json({ user: resp, token });
});

server.post('/auth/login', (req, res) => {
  const db = router.db;
  const { email, password } = req.body;
  if(!email || !password) return res.status(400).json({error: 'email and password required'});
  const user = db.get('users').find({ email, password }).value();
  if(!user) return res.status(401).json({error: 'invalid credentials'});
  const token = genToken();
  db.get('users').find({ id: user.id }).assign({ token }).write();
  const resp = Object.assign({}, user); delete resp.password;
  res.json({ user: resp, token });
});

server.use((req,res,next)=>{
  const method = req.method;
  if(['POST','PUT','PATCH','DELETE'].includes(method) && req.path.startsWith('/businesses')){
    const auth = req.get('Authorization') || '';
    const m = auth.match(/Bearer (.+)/);
    if(!m) return res.status(401).json({error:'missing token'});
    const token = m[1];
    const db = router.db;
    const user = db.get('users').find({ token }).value();
    if(!user) return res.status(401).json({error:'invalid token'});
    req.user = user;
  }
  next();
});

server.use(router);

const PORT = process.env.PORT || 8080;
server.listen(PORT, ()=>{
  console.log('JSON Server running on port', PORT);
});
