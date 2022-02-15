import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import { Button, Grid, TextField } from '@mui/material';
import { useRouter } from 'next/router'
import { useDispatch, useSelector } from 'react-redux'
import { setName } from '../../../store'
import Copyright from '../../../src/Copyright';

export default function Index() {
  const router = useRouter()
  const { roomId } = router.query
  const dispatch = useDispatch()
  const name = useSelector((state) => state.name)

  const handleJoinRoom = async () => {
    router.push(`/rooms/${roomId}`)
  }

  const handleNameChange = async (event) => {
    dispatch(setName(event.target.value))
  }

  return (
    <Container component="main" maxWidth="xs">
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
        <Box sx={{
          mt: 3,
          width: '100%',
        }}>
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <TextField
                autoComplete="given-name"
                required
                fullWidth
                label="Name"
                autoFocus
                value={name}
                onChange={handleNameChange}
              />
            </Grid>
          </Grid>
          
          <Button
            type="submit"
            fullWidth
            variant="contained"
            sx={{ mt: 3, mb: 2 }}
            onClick={handleJoinRoom}
          >
            {`Join Room ${roomId}`}
          </Button>
        </Box>
      </Box>
      <Copyright />
    </Container>
  );
}
