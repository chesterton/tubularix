# Extrae las funciones de juego del C++ original y las compila con un Qt mínimo simulado.
import re,sys
d=sys.argv[1]
g=open(d+'/gameboard.cpp',encoding='utf8').read(); p=open(d+'/piece.cpp',encoding='utf8').read(); ph=open(d+'/piece.h',encoding='utf8').read()
names='generatePieces updateScenario moveLeft moveRight moveToCol moveDown rotatePieceClockwise rotatePieceCounterClockwise speedUp restoreSpeed dropPiece checkCollisions checkPreviousCollisions checkLines levelUp calculateScore calculateFallPosition calculateEmptySquaresUnderDroppedPiece startGame stopGame destroyLines addLines clearScenario gravity doAnimations'.split()
fs=[]
for n in names:
    m=re.search(r'^\w[\w ]*GameBoard::'+n+r'\(.*?^}\n',g,re.S|re.M); fs.append(m[0])
m=open(d+'/mainwindow.cpp',encoding='utf8').read()
ai=re.search(r'^void MainWindow::aiMovement1\(\).*?^}\n',m,re.S|re.M)[0].replace('MainWindow::','').replace('gameBoard->','gb.')
ai=ai.replace('static int emptySquares','').replace('static int pieceFirstUp','')
ai=ai.replace(' = -1;\n = -1;','')
ai='int emptySquares=-1,pieceFirstUp=-1;\n'+re.sub(r'^\s*(?:static int (?:emptySquares|pieceFirstUp) = -1;| = -1;)\n','',re.search(r'^void.*',ai,re.S)[0],flags=re.M)
strip=lambda s:re.sub(r'#include.*','',s)
decl='\n'.join(re.sub(r'GameBoard::','',f.split('\n{')[0]).replace('bool repaint)','bool repaint)')+';' for f in fs)
open('ref.cpp','w').write(r'''
#include <vector>
#include <deque>
#include <cstdio>
#include <iostream>
#include <string>
using namespace std;
#define emit
deque<int> holes; int qrand(){ if(holes.empty()) return 0; int v=holes.front(); holes.pop_front(); return v; }
struct QTimer{ bool on=false; int iv=0; int left=0; bool isActive(){return on;} int interval(){return iv;}
 void setInterval(int n){iv=n; if(on) left=n;} void start(int n){iv=n;left=n;on=true;} void stop(){on=false;} };
struct QTime{void restart(){}};
template<class T> struct QList: vector<T>{ bool isEmpty(){return this->empty();} T first(){return this->front();} void removeFirst(){this->erase(this->begin());} void append(T v){this->push_back(v);} };
'''+strip(ph)+strip(p)+r'''
enum {stopped = 0, started, paused, showingMessage};
struct GameBoard{
 enum{FAST_SPEED=25}; enum {tubularix = 1, invertedTubularix, tetrisWithoutWalls, invertedTetrisWithoutWalls,tetris, invertedTetris}; 
 int rows,columns; bool piecesAppearGradually; int gameMode,startLevel; int gState=0,timeInterval=0,timeElapsed=0,destroyedLines=0,destroyLinesStep=0; float linesToAdd=0; int currentLevel=0; long currentScore=0; int fastFallHeight=0; bool fast=false;
 QList<char> scenario,scenarioChanges; Piece cp,np; Piece*currentPiece=&cp,*nextPiece=&np; int fullLinesCounter=0,fullLines[4]; QTimer T1,T2,*pieceTimer=&T1,*animTimer=&T2; QTime time;
 bool piecePaintingNeeded,scenarioPaintingNeeded,scenarioChangesPaintingNeeded,pieceGrabbed; int piecePosClicked; QList<int> nextPieces; int sent=0;
 int gameState(){return gState;} void setGameState(int s){gState=s;} void repaint(){} void fullRepaint(bool){} void nextPieceNeeded(){} void gameStarted(){} void gameStopped(){} void linesDestroyed(int n){sent+=n;}
 Piece*piece(){return currentPiece;} int totalColumns(){return columns;}
'''+decl.replace('startGame(bool repaint)','startGame(bool repaint=false)').replace('updateScenario(bool deletePiece)','updateScenario(bool deletePiece=false)')+'\n};\n'+'\n'.join(fs).replace('if(repaint)\n\t\tfullRepaint(true);','')+r'''
GameBoard gb;
'''+ai+r'''
int main(){ int style,np,nh,nc,ticks; 
 cin>>gb.rows>>gb.columns>>gb.gameMode>>gb.startLevel>>gb.piecesAppearGradually>>style>>np; for(int i=0;i<np;i++){int k;cin>>k;gb.nextPieces.append(k);} cin>>nh; for(int i=0;i<nh;i++){int k;cin>>k;holes.push_back(k);} 
 gb.cp.setRotationStyle(style); gb.np.setRotationStyle(style); for(auto&r:gb.cp.pieceMatrix)for(char&c:r)c=0;
 gb.startGame();
 cin>>ticks>>nc; vector<pair<int,int>> cm(nc); for(auto&c:cm)cin>>c.first>>c.second; size_t k=0;
 for(int t=0;t<ticks;t++){ 
  for(;k<cm.size()&&cm[k].first==t;k++){ if(gb.gState!=1) continue; switch(cm[k].second){case 0:gb.moveLeft();break;case 1:gb.moveRight();break;case 2:gb.rotatePieceClockwise();break;case 3:gb.rotatePieceCounterClockwise();break;case 4:gb.speedUp();break;case 5:gb.restoreSpeed();break;case 6:gb.dropPiece();break;case 7:gb.linesToAdd+=1;break;case 8:gb.moveDown();break;case 9:if(gb.T1.on)aiMovement1();break;}}
  if(gb.gState==1){ if(gb.T2.on){ if((gb.T2.left-=5)<=0){ gb.T2.left+=170; int l=gb.T2.left; gb.doAnimations(); if(gb.T2.on)gb.T2.left=l; } }
   else if(gb.T1.on&&(gb.T1.left-=5)<=0){ gb.T1.left+=gb.T1.iv; gb.gravity(); } }
  if(t%20==0||gb.gState!=1){ unsigned h=0; for(char c:gb.scenario)h=h*31+(c>50?c-50:c); printf("%d %d %ld %d %d %d %d %d %d %u\n",t,gb.gState,gb.currentScore,gb.currentLevel,gb.destroyedLines,gb.cp.posX(),gb.cp.posY(),gb.cp.rotationPos(),gb.sent,h);} 
  if(gb.gState!=1) break; }
}''')
