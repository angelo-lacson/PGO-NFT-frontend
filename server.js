const dotenv = require('dotenv');
dotenv.config();
const express = require('express');
const fs = require("fs");
const app = express();
const cors = require("cors");
const request = require('request');
const pengolinSwap = require('./src/contract/pengolinswap.json');
var ethers = require('ethers');
const bodyParser = require('body-parser');

let corsOptions = {
    origin: process.env.FRONT_ORIGIN.split(' ')
};

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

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

const fetchTransaction = (res, txHash) => {
    const api = 'https://blockexplorer.pengolincoin.xyz/api/getrawtransaction?txid=' + txHash + '&decrypt=1';

    request(api, function (error, response, body) {
        if (error) {
            res.send({ 'success': false, 'msg': error });
            return;
        }
        if (response && response.statusCode === 200 && body.indexOf('There was an error. Check your console') === -1) {
            try {
                body = JSON.parse(body);
                const confirmations = body.confirmations;
                if (confirmations < 3) {
                    res.send({ 'success': false, 'msg': 'Transaction is not confirmed yet' });
                    return;
                }

                const vouts = body.vout;
                if(!vouts && vouts.length < 1) {
                    res.send({
                        'success': false, 'msg': 'Invalid Transaction Hash'
                    });
                    return;    
                }
                let address;
                try {
                    address = vouts[1].scriptPubKey.addresses[0];
                } catch (error) {
                    console.log(error);
                    res.send({
                        'success': false, 'msg': 'Invalid Transaction Hash'
                    });
                    return;
                }
                if(address) {
                    res.send({
                        'success': true, 'address': address
                    });
                } else {
                    res.send({
                        'success': false, 'msg': 'Invalid Transaction Hash'
                    });
                }
            } catch (error) {
                console.log(error);
                res.send({
                    'success': false, 'msg': 'Invalid Transaction Hash'
                });
            }
        } else {
            res.send({ 'success': false, 'msg': 'Invalid Transaction Hash' });
        }
    });
}

app.get('/address/:txHash', (req, res) => {
    const txHash = req.params.txHash;
    const api = 'https://blockexplorer.pengolincoin.xyz/api/getrawtransaction?txid=' + txHash + '&decrypt=1';
    request(api, function (error, response, body) {
        if (error) {
            res.send({ 'success': false, 'msg': error });
            return;
        }
        if (response && response.statusCode === 200 && body.indexOf('There was an error. Check your console') === -1) {
            try {
                body = JSON.parse(body);
                const confirmations = body.confirmations;
                if (confirmations < 3) {
                    res.send({ 'success': false, 'msg': 'Transaction is not confirmed yet' });
                    return;
                }
                const vouts = body.vout;
                if (!vouts && vouts.length < 1) {
                    res.send({
                        'success': false, 'msg': 'Invalid Transaction Hash'
                    });
                    return;
                }
                for (let index = 0; index < vouts.length; index++) {
                    const vout = vouts[index];
                    if (vout.scriptPubKey.addresses && vout.scriptPubKey.addresses.length > 0) {
                        let address = vout.scriptPubKey.addresses[0];
                        if (address.toLowerCase() !== process.env.TARGET_PGO_ADDRESS.toLowerCase()) {
                            res.send({
                                'success': true, 'address': address
                            });
                            return;
                        }
                    }
                }
                // const txId = body.vin[0].txid;
                // fetchTransaction(res, txId);

                res.send({
                    'success': false, 'msg': 'Invalid Transaction Hash'
                });
            } catch (error) {
                console.log(error);
                res.send({
                    'success': false, 'msg': 'Invalid Transaction Hash'
                });
            }
        } else {
            res.send({ 'success': false, 'msg': 'Invalid Transaction Hash' });
        }
    });
});

app.post('/signature', (req, res) => {
    const txHash = req.body.txHash;
    const txAmount = req.body.txAmount;
    const msgHash = req.body.msgHash;
    const txAddress = req.body.txAddress;

    const api = 'https://blockexplorer.pengolincoin.xyz/api/getrawtransaction?txid=' + txHash + '&decrypt=1';
    request(api, function (error, response, body) {
        if (error) {
            res.send({ 'success': false, 'msg': error });
            return;
        }
        if (response && response.statusCode === 200 && body.indexOf('There was an error. Check your console') === -1) {
            try {
                body = JSON.parse(body);
                const confirmations = body.confirmations;
                if (confirmations < 3) {
                    res.send({ 'success': false, 'msg': 'Transaction is not confirmed yet' });
                    return;
                }
                const vouts = body.vout.filter((item) => parseFloat(item.value) === parseFloat(txAmount) && item.scriptPubKey.addresses.indexOf(process.env.TARGET_PGO_ADDRESS) > -1);
                if (vouts.length === 0) {
                    res.send({ 'success': false, 'msg': 'Invalid Transaction Amount or Target Address' });
                    return;
                }

                const options = {
                    url: 'http://23.88.100.234:33002/',
                    method: 'POST',
                    auth: {
                        user: 'ldlrjvrqplnzeik',
                        pass: 'wmbsdcxxbulyfnntpydrjllvvtpwnfb'
                    },
                    headers: {
                        'Content-Type': 'text/plain'
                    },
                    body: JSON.stringify({
                        jsonrpc: '1.0',
                        id: 'curltest',
                        method: 'verifymessage',
                        params: [
                            txAddress,
                            msgHash,
                            'pengolinswap'
                        ]
                    })
                };

                request(options, (err, res1, bod) => {
                    if (err) {
                        res.send({ 'success': false, 'msg': err });
                        return;
                    } else {
                        bod = JSON.parse(bod);
                        console.log(bod);
                        if (!bod.result) {
                            res.send({ 'success': false, 'msg': 'You are not the owner of the address' });
                            return;
                        }

                        let provider;
                        if (process.env.CHAIN == 'bscTestnet') {
                            const bscTestnetRpcUrl = 'https://data-seed-prebsc-1-s1.binance.org:8545';
                            provider = new ethers.providers.JsonRpcProvider(bscTestnetRpcUrl);
                        } else if (process.env.CHAIN == 'bscMainnet') {
                            const bscTestnetRpcUrl = 'https://bsc-dataseed.binance.org';
                            provider = new ethers.providers.JsonRpcProvider(bscTestnetRpcUrl);
                        } else {
                            provider = new ethers.providers.InfuraProvider(process.env.CHAIN, process.env.INFRA_KEY);
                        }

                        const nftContract = new ethers.Contract(pengolinSwap.address, pengolinSwap.abi, provider);

                        nftContract.getMessageHash(txHash, ethers.utils.parseEther(txAmount, 'ether')).then((response) => {
                            let wallet = new ethers.Wallet(process.env.SIGNATURE_PRIVATE_KEY);
                            wallet.signMessage(ethers.utils.arrayify(response)).then((signature) => {
                                res.send({ 'success': true, 'msg': signature, 'hash': response });
                            }).catch((err) => {
                                res.send({ 'success': false, 'msg': err });
                            });
                        }).catch((err) => {
                        }).finally(() => {
                        });
                    }
                });

            } catch (error) {
                console.log(error);
                res.send({
                    'success': false, 'msg': 'Invalid Transaction Hash'
                });
            }
        } else {
            res.send({ 'success': false, 'msg': 'Invalid Transaction Hash' });
        }
    });
});

const port = process.env.BACKEND_PORT || 8082;
console.log(port);

app.listen(port, 'localhost', () => console.log(`Server running on port ${port}`));