import socket,time
s=socket.socket(); s.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1); s.bind(("127.0.0.1",8977)); s.listen(5); k=[]
while True: k.append(s.accept())
