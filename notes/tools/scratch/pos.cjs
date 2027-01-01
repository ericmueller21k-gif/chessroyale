const { Chess } = require("/home/user/chessroyale/node_modules/chess.js");
const c = new Chess("rn2kb1r/ppp1pppp/5n2/8/4qPb1/1QP5/PP1P2PP/RNB1KBNR w KQkq - 3 6"); console.log("check", c.inCheck(), c.moves());
