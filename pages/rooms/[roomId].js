import { useEffect, useState } from 'react';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import * as Colyseus from "colyseus.js"; // not necessary if included via <script> tag.
import { Button, Card, CardContent, Grid, Input, List, ListItem, ListItemButton, ListItemText, Modal, Paper } from '@mui/material';
import { useRouter } from 'next/router'
import { useDispatch, useSelector } from 'react-redux'
import { setSessionId } from '../../store';
import Copyright from '../../src/Copyright';
import { useTheme } from '@mui/styles';

let room;

const modalBoxStyle = {
  position: 'absolute',
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  width: 400,
  bgcolor: 'background.paper',
  border: '2px solid #000',
  boxShadow: 24,
  p: 4,
};

const flexContainer = {
  display: 'flex',
  flexDirection: 'row',
  padding: 0,
};

export default function Index() {
  const router = useRouter()
  const dispatch = useDispatch()
  const name = useSelector((state) => state.name)
  const sessionId = useSelector((state) => state.sessionId)
  const { roomId } = router.query
  const theme = useTheme();

  const [tellerStory, setTellerStory] = useState('')
  const [selectedCard, setSelectedCard] = useState(null)
  const [gameState, setGameState] = useState({})
  const [cards, setCards] = useState({})
  const [canSubmit, setCanSubmit] = useState(true)
  const [tellerCard, setTellerCard] = useState(null)

  const handleStoryChange = async (event) => {
    setTellerStory(event.target.value)
  }

  const handleStartGame = async () => {
    room.send('host_start')
  }

  const handleTellerSubmit = async () => {
    room.send('teller_submit', {
      pickedCard: selectedCard,
      tellerStory,
    })
    setTellerStory('')
    setSelectedCard(null)
  }

  const handlePlayerSubmit = async () => {
    room.send('player_submit', {
      pickedCard: selectedCard,
    })
    setSelectedCard(null)
    setCanSubmit(false)
  }

  const handlePlayerVote = async () => {
    room.send('player_vote', {
      votedCard: selectedCard,
    })
    setSelectedCard(null)
    setCanSubmit(true)
  }

  const handleCardSelect = (event, card) => {
    setSelectedCard(card)
  }

  const connectRoom = async () => {
    const client = new Colyseus.Client('ws://localhost:2567')
    if (roomId === 'new') {
      if (name) {
        let _room = await client.create('my_room', {name, isHost: true})
        router.push(`/rooms/${_room.id}`)
        return _room
      } else {
        router.push(`/`)
      }
    } else if (sessionId) {
      return await client.reconnect(roomId, sessionId)
    } else {
      if (name) {
        return await client.joinById(roomId, {name})
      } else {
        router.push(`/rooms/${roomId}/join`)
      }
    }
  }

  useEffect(() => {
    const connect = async () => {
      room = await connectRoom();
      if (room) {
        dispatch(setSessionId(room.sessionId))

        room.onStateChange(async (state) => {
          console.log("the room state has been updated:", state);
          console.log("players:", [...state.players]);
          setGameState({
            players: [...state.players].map(item => ({...item[1], sessionId: item[0]})),
            state: state.state,
            tellerPlayer: state.tellerPlayer,
            tellerStory: state.tellerStory,
          })
    
          const tempCards = {};
          let resp
          let cardDetail
          for (const [key, value] of state.players.entries()) {
            if (value.pickedCard) {
              resp = await fetch(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${value.pickedCard}`)
              cardDetail = await resp.json()
              tempCards[value.pickedCard] = cardDetail.primaryImageSmall
            }
            for (const card of value.cards.values()) {
              resp = await fetch(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${card}`)
              cardDetail = await resp.json()
              tempCards[card] = cardDetail.primaryImageSmall
            }
          }
    
          setCards(tempCards)
        });
    
        room.onMessage("broadcast_teller_card", async (message) => {
          setTellerCard(message.tellerCard)
          setTimeout(() => {
            setTellerCard('')
          }, 5000);
        });
      }
    }

    connect();
  }, [])

  const renderStateText = () => {
    switch (gameState.state) {
      case 'pending':
        return 'Waiting other players';
      case 'telling':
        return `${gameState?.players?.find(player => player.sessionId === gameState?.tellerPlayer).name} telling the story`;
      case 'picking':
        return 'Players choosing arts for the story';
      case 'voting':
        return 'Players voting storyteller\'s art';
      default: 
        return '';
    }
  }

  const renderState = () => {
    return (
      <Card variant="outlined" sx={{ m: 2, maxWidth: 600 }}>
        <CardContent>
          <Typography variant="h4" component="h1">
            {renderStateText()}
          </Typography>
        </CardContent>
      </Card>
    )
  }

  const renderStart = () => {
    if (gameState.state === 'pending' && gameState?.players?.some(player => player.sessionId === sessionId && player.isHost)) {
      return (
        <Button variant="contained" onClick={handleStartGame}>
          Start Game
        </Button>
      )
    }
  }

  const renderPending = () => {
    if (gameState.state === 'pending') {
      return (
        <Box
          sx={{
            marginTop: 8,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <Typography component="h1" variant="h5">
            ARTXIT
          </Typography>
          {renderState()}
          {renderStart()}
          <List>
            {
              gameState?.players?.map(player => (
                <ListItem disablePadding key={player.sessionId}>
                  <ListItemText primary={player.name} />
                </ListItem>
              ))
            }
          </List>
        </Box>
      )
    }
    return null
  }

  const renderSubmitStory = () => {
    if (gameState.state === 'telling' && gameState?.tellerPlayer === sessionId) {
      return (
        <>
          <Input placeholder='Story' value={tellerStory} onChange={handleStoryChange} />
          <Button variant="contained" onClick={handleTellerSubmit}>
            Submit
          </Button>
        </>
      )
    }
    return null
  }

  const renderGame = () => {
    if (gameState.state != 'pending') {
      return (
        <Grid container sx={{ height: '100vh' }}>
          <Grid
            item
            xs={12}
            sm={10}
            md={10}
            sx={{
              backgroundImage: 'url(https://source.unsplash.com/random)',
              backgroundRepeat: 'no-repeat',
              backgroundColor: (t) =>
                t.palette.mode === 'light' ? t.palette.grey[50] : t.palette.grey[900],
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            {renderState()}
            <Card variant="outlined" sx={{ m: 2 }}>
              <CardContent
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                }}
              >
                <Typography variant="h5" component="h2" gutterBottom>
                  My Arts
                </Typography>
                <List style={flexContainer}>
                {
                  gameState?.players?.find(player => player.sessionId === sessionId)?.cards?.map(card => (
                    <ListItem key={card} sx={{ padding: '2px' }}>
                      <ListItemButton
                        disabled={!(gameState.state === 'telling' && gameState?.tellerPlayer === sessionId)}
                        selected={selectedCard === card} 
                        onClick={(event) => handleCardSelect(event, card)}
                        sx={{
                          height: '100%',
                          verticalAlign: 'middle',
                          backgroundColor: '#000',
                          borderRadius: '10px',
                          '&.Mui-selected, &:hover, &.Mui-selected:hover': {
                            backgroundColor: theme.palette.primary.main,
                          },
                          '&.Mui-disabled': {
                            opacity: 1,
                          }
                        }}
                      >
                        <img src={cards[card]} width={'100%'}/>
                      </ListItemButton>
                    </ListItem>
                  ))
                }
                </List>
                {renderSubmitStory()}
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={2} md={2} elevation={6} square>
            <Card variant="outlined" sx={{ m: 2 }}>
              <CardContent>
                <Typography variant="h6" component="h2" gutterBottom>
                  Leaderboard
                </Typography>
                <List>
                  {
                    gameState?.players?.sort((a, b) => b.point - a.point).map(player => (
                      <ListItem disablePadding key={player.sessionId}
                        secondaryAction={
                          <ListItemText primary={player.point} />
                        }
                      >
                        <ListItemText primary={player.name} />
                      </ListItem>
                    ))
                  }
                </List>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )
    }
    return null
  }

  const renderScreen = () => {
    // if (!room) {
    //   return null
    // }

    return (
      <>
        {renderPending()}
        {renderGame()}
      </>
    )
  }
  
  return (
    <Container component="main" maxWidth='false' disableGutters>
      {renderScreen()}
      <Box sx={{ my: 8 }}>
        {
          gameState.state === 'telling' && gameState?.tellerPlayer != sessionId && (
            <Card variant="outlined">
              <Typography variant="h5" component="h2" gutterBottom>
                My Cards
              </Typography>
              <CardContent>
                <List style={flexContainer}>
                {
                  gameState?.players?.find(player => player.sessionId === sessionId)?.cards?.map(card => (
                    <ListItem key={card}>
                      <img src={cards[card]} width={'100%'}/>
                    </ListItem>
                  ))
                }
                </List>
              </CardContent>
            </Card>
          )
        }
        {
          gameState.state === 'picking' && gameState?.tellerPlayer === sessionId && (
            <>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="h5" component="h2" gutterBottom>
                    {`Story: ${gameState?.tellerStory}`}
                  </Typography>
                </CardContent>
              </Card>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="h5" component="h2" gutterBottom>
                    My Cards
                  </Typography>
                  <List style={flexContainer}>
                  {
                    gameState?.players?.find(player => player.sessionId === sessionId)?.cards?.map(card => (
                      <ListItem disablePadding key={card}>
                        <img src={cards[card]} width={'100%'}/>
                      </ListItem>
                    ))
                  }
                  </List>
                </CardContent>
              </Card>
            </>
          )
        }
        {
          gameState.state === 'picking' && gameState?.tellerPlayer != sessionId && (
            <>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="h5" component="h2" gutterBottom>
                    {`Story: ${gameState?.tellerStory}`}
                  </Typography>
                </CardContent>
              </Card>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="h5" component="h2" gutterBottom>
                    My Cards
                  </Typography>
                  <List style={flexContainer}>
                  {
                    gameState?.players?.find(player => player.sessionId === sessionId)?.cards?.map(card => (
                      <ListItem disablePadding key={card}>
                        <ListItemButton
                          selected={selectedCard === card} 
                          onClick={(event) => handleCardSelect(event, card)}
                        >
                          <img src={cards[card]} width={'100%'}/>
                        </ListItemButton>
                      </ListItem>
                    ))
                  }
                  </List>
                  {
                    canSubmit && (
                      <Box>
                        <Button variant="contained" onClick={handlePlayerSubmit}>
                          Submit
                        </Button>
                      </Box>
                    )
                  }
                </CardContent>
              </Card>
            </>
          )
        }
        {
          gameState.state === 'voting' && gameState?.tellerPlayer === sessionId && (
            <>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="h5" component="h2" gutterBottom>
                    {`Story: ${gameState?.tellerStory}`}
                  </Typography>
                  <Typography variant="h5" component="h2" gutterBottom>
                    Submitted Cards
                  </Typography>
                  <List style={flexContainer}>
                  {
                    gameState?.players?.sort((a, b) => a.pickedCard - b.pickedCard).map(player => (
                      <ListItem disablePadding key={player.pickedCard}>
                        <img src={cards[player.pickedCard]} width={'100%'}/>
                      </ListItem>
                    ))
                  }
                  </List>
                </CardContent>
              </Card>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="h5" component="h2" gutterBottom>
                    My Cards
                  </Typography>
                  <List style={flexContainer}>
                  {
                    gameState?.players?.find(player => player.sessionId === sessionId)?.cards?.map(card => (
                      <ListItem disablePadding key={card}>
                        <img src={cards[card]} width={'100%'}/>
                      </ListItem>
                    ))
                  }
                  </List>
                </CardContent>
              </Card>
            </>
          )
        }
        {
          gameState.state === 'voting' && gameState?.tellerPlayer != sessionId && (
            <>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="h5" component="h2" gutterBottom>
                    {`Story: ${gameState?.tellerStory}`}
                  </Typography>
                  <Typography variant="h5" component="h2" gutterBottom>
                    Submitted Cards
                  </Typography>
                  <List style={flexContainer}>
                  {
                    gameState?.players?.sort((a, b) => a.pickedCard - b.pickedCard).map(player => (
                      <ListItem disablePadding key={player.pickedCard}>
                        {
                          sessionId === player.sessionId ? (
                            <img src={cards[player.pickedCard]} width={'100%'}/>
                          ) : (
                            <ListItemButton
                              selected={selectedCard === player.pickedCard} 
                              onClick={(event) => handleCardSelect(event, player.pickedCard)}
                            >
                              <img src={cards[player.pickedCard]} width={'100%'}/>
                            </ListItemButton>
                          )
                        }
                      </ListItem>
                    ))
                  }
                  </List>
                  <Box>
                    <Button variant="contained" onClick={handlePlayerVote}>
                      Vote
                    </Button>
                  </Box>
                </CardContent>
              </Card>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="h5" component="h2" gutterBottom>
                    My Cards
                  </Typography>
                  <List style={flexContainer}>
                  {
                    gameState?.players?.find(player => player.sessionId === sessionId)?.cards?.map(card => (
                      <ListItem disablePadding key={card}>
                        <img src={cards[card]} width={'100%'}/>
                      </ListItem>
                    ))
                  }
                  </List>
                </CardContent>
              </Card>
            </>
          )
        }
      </Box>
      <Modal
        open={tellerCard}
        aria-labelledby="modal-modal-title"
        aria-describedby="modal-modal-description"
      >
        <Box sx={modalBoxStyle}>
          <img src={cards[tellerCard]} width={'100%'}/>
        </Box>
      </Modal>
      <Copyright />
    </Container>
  );
}
