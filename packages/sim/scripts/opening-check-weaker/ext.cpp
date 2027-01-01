// stdin: PGN text. stdout: one tab line per blitz/rapid game: day type base inc wHash bHash wElo bElo result plies "san san ..." "clk clk ..." (first 30 half-moves)
#include <cstdio>
#include <cstring>
#include <string>
#include <cstdint>
#include <cstdlib>
using namespace std;
static uint64_t salt;
static uint64_t h(const char*s,size_t n){uint64_t x=1469598103934665603ULL^salt;for(size_t i=0;i<n;i++){x^=(unsigned char)(s[i]|32);x*=1099511628211ULL;}x^=x>>31;x*=0x9E3779B97F4A7C15ULL;x^=x>>29;return x;}
int main(){FILE*r=fopen("/dev/urandom","rb");const char*sf=getenv("SALTFILE");if(sf){fclose(r);r=fopen(sf,"rb");}if(fread(&salt,8,1,r)!=1)return 1;
 static char buf[1<<20];string ev,tc,day,term,res;uint64_t w=0,b=0;int we=0,be=0;bool bot=false;
 setvbuf(stdin,0,_IOFBF,1<<22);setvbuf(stdout,0,_IOFBF,1<<22);
 while(fgets(buf,sizeof buf,stdin)){
  if(buf[0]=='['){char*q=strchr(buf,'"');if(!q)continue;char*e=strrchr(buf,'"');if(e<=q)continue;size_t n=e-q-1;q++;
   #define T(x) (!strncmp(buf+1,x" ",sizeof(x)))
   if(T("Event")){ev.assign(q,n);bot=false;we=be=0;w=b=0;}
   else if(T("White"))w=h(q,n);else if(T("Black"))b=h(q,n);
   else if(T("WhiteElo"))we=atoi(q);else if(T("BlackElo"))be=atoi(q);
   else if(T("UTCDate"))day.assign(q,n);else if(T("TimeControl"))tc.assign(q,n);else if(T("Termination"))term.assign(q,n);else if(T("Result"))res.assign(q,n);
   else if((T("WhiteTitle")||T("BlackTitle"))&&!strncmp(q,"BOT",3))bot=true;
   continue;}
  if(buf[0]!='1')continue;
  char ty=0;if(ev.find("Blitz")!=string::npos&&ev.find("SuperBlitz")==string::npos)ty='b';else if(ev.find("Rapid")!=string::npos)ty='r';
  if(!ty||bot||(term!="Normal"&&term!="Time forfeit"))continue;
  string sans,clks;int k=0;char*p=buf;
  while(*p&&k<30){while(*p==' ')p++;if(!*p||*p=='\n')break;
   if(*p=='{'){char*e=strchr(p,'}');if(!e)break;char*c=strstr(p,"%clk ");if(c&&c<e){int H=0,M=0;int S=0;sscanf(c+5,"%d:%d:%d",&H,&M,&S);if(clks.size())clks+=' ';clks+=to_string(H*3600+M*60+S);}p=e+1;continue;}
   char*e=p;while(*e&&*e!=' '&&*e!='\n')e++;
   if(*p>='0'&&*p<='9'&&(strchr(p,'.')&&strchr(p,'.')<e)){p=e;continue;}
   if((*p>='0'&&*p<='9')||*p=='*'||*p=='$'){if(*p=='$'){p=e;continue;}break;}
   size_t n=e-p;while(n&&(p[n-1]=='!'||p[n-1]=='?'))n--;
   if(sans.size())sans+=' ';sans.append(p,n);k++;p=e;}
  if(k<6)continue;
  const char*plus=strchr(tc.c_str(),'+');int base=atoi(tc.c_str()),inc=plus?atoi(plus+1):0;
  printf("%s\t%c\t%d\t%d\t%016llx\t%016llx\t%d\t%d\t%d\t%s\t%s\n",day.c_str()+8,ty,base,inc,(unsigned long long)w,(unsigned long long)b,we,be,k,sans.c_str(),clks.c_str());
 }}
