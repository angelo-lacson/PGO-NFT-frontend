const dotenv = require('dotenv');
dotenv.config();
const express = require('express');
const fs = require("fs");
const app = express();
const cors = require("cors");
var ethers = require('ethers');
let corsOptions = {
    origin: process.env.FRONT_ORIGIN.split(' ')
};

app.use(cors(corsOptions));

app.get('/arts/:artType/:tokenId', (req, res) => {
    const artType = req.params.artType;
    const tokenId = req.params.tokenId;
    if (artType === null || artType === undefined || (artType !== 'images' && artType !== 'jsons')) {
        res.send('404');
    } else {
        var fileContents = fs.readFileSync('./public/arts/' + artType + '/' + tokenId);
        if (artType === 'jsons') {
            res.send(fileContents.toString());
        } else {
            res.writeHead(200, { 'Content-type': 'image/jpg' });
            res.end(fileContents);
        }
    }
});

app.get('/signature/:txHash', (req, res) => {
    const txHash = req.params.txHash;
    let wallet = new ethers.Wallet(process.env.SIGNATURE_PRIVATE_KEY);
    wallet.signMessage(txHash).then((msg) => {
        res.send({ 'success': true, 'msg': msg });
    }).catch((err) => {
        res.send({ 'success': err, 'msg': err });
    });
    console.log(txHash);
});

const port = process.env.BACKEND_PORT || 8082;

app.listen(port, 'localhost', () => console.log(`Server running on port ${port}`));